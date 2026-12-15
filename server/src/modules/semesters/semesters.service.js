const { Op, QueryTypes } = require("sequelize");
const {
  Semester, SemesterBatch, Batch, Course, Enrollment, GradeReport, GradeMark, User, AttendanceDate, AttendanceMark, JoinRequest,
  Assignment, Content, Announcement, ClassSession, CatalogCourse, sequelize,
} = require("../../models");
const { conflict, badRequest } = require("../../utils/httpError");
const { monthYear } = require("../../utils/format");
const { MAX_LEVEL, levelLabel } = require("../../utils/levels");
const { snapshotBatch, ensureOfferings } = require("../courses/offerings.service");

/* Courses of a semester that still owe an approved final report. A course
   with no active students needs no report. */
async function pendingCourseIds(semesterId, t) {
  const rows = await sequelize.query(
    `SELECT c.id FROM courses c LEFT JOIN grade_reports g ON g.course_id = c.id
     WHERE c.semester_id = :semesterId AND (g.status IS NULL OR g.status <> 'approved')
       AND EXISTS (SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active')`,
    { replacements: { semesterId }, type: QueryTypes.SELECT, transaction: t },
  );
  return rows.map((r) => r.id);
}

/* What each batch did in each semester: its level, students, courses with
   their teachers and results, and average attendance; plus how many
   courses still owe a final report. Five queries for any number of
   semesters, run side by side, so a far-away database costs two round
   trips instead of dozens. */
async function summariesFor(semesterIds) {
  const ids = semesterIds.length ? semesterIds : [0];
  const [levels, courses] = await Promise.all([
    SemesterBatch.findAll({ where: { semesterId: { [Op.in]: ids } }, include: [{ model: Batch, as: "batch" }], order: [["level", "DESC"]] }),
    Course.findAll({
      where: { semesterId: { [Op.in]: ids } },
      attributes: ["id", "semesterId", "batchId", "code", "title", "credits"],
      include: [
        { model: GradeReport, as: "gradeReport", attributes: ["status"] },
        { model: User, as: "teacher", attributes: ["id", "name"] },
      ],
      order: [["code", "ASC"], ["id", "ASC"]],
    }),
  ]);
  const courseIds = courses.map((c) => c.id).concat(0);
  const [enrolled, att] = await Promise.all([
    Enrollment.findAll({ where: { courseId: { [Op.in]: courseIds }, status: "active" }, attributes: ["courseId", "reg"], raw: true }),
    sequelize.query(
      `SELECT d.course_id AS courseId, COUNT(m.id) AS marked, COALESCE(SUM(m.present), 0) AS present
       FROM attendance_dates d JOIN attendance_marks m ON m.attendance_date_id = d.id
       WHERE d.course_id IN (:courseIds) GROUP BY d.course_id`,
      { replacements: { courseIds }, type: QueryTypes.SELECT },
    ),
  ]);
  const regsOf = new Map();
  for (const e of enrolled) { if (!regsOf.has(e.courseId)) regsOf.set(e.courseId, []); regsOf.get(e.courseId).push(e.reg); }
  const attOf = new Map(att.map((r) => [r.courseId, r]));

  const out = new Map();
  for (const semId of semesterIds) {
    const semCourses = courses.filter((c) => c.semesterId === semId);
    const pending = semCourses.filter((c) => (regsOf.get(c.id) || []).length && c.gradeReport?.status !== "approved").length;
    const batches = levels.filter((l) => l.semesterId === semId).map((l) => {
      const list = semCourses.filter((c) => c.batchId === l.batchId);
      const regs = new Set();
      let present = 0;
      let marked = 0;
      const rows = list.map((c) => {
        const active = regsOf.get(c.id) || [];
        active.forEach((r) => regs.add(r));
        const a = attOf.get(c.id);
        if (a) { marked += Number(a.marked); present += Number(a.present); }
        return {
          id: c.id, code: c.code, title: c.title, credits: Number(c.credits), teacherName: c.teacher?.name || null,
          students: active.length, report: active.length ? c.gradeReport?.status || "draft" : null,
        };
      });
      const needReport = rows.filter((c) => c.report);
      return {
        batchId: l.batchId, name: l.batch.name, session: l.batch.session, level: l.level, levelLabel: levelLabel(l.level),
        graduatedAfter: l.batch.status === "graduated" && l.level === MAX_LEVEL,
        students: regs.size, courses: rows, credits: rows.reduce((n, c) => n + c.credits, 0),
        teachers: [...new Set(rows.map((c) => c.teacherName).filter(Boolean))],
        resultsApproved: needReport.filter((c) => c.report === "approved").length, resultsTotal: needReport.length,
        attendancePct: marked ? Math.round((present / marked) * 100) : null,
      };
    });
    out.set(semId, { pending, batches });
  }
  return out;
}

const batchSummaries = async (semesterId) => (await summariesFor([semesterId])).get(semesterId).batches;

async function list() {
  const sems = await Semester.findAll({ order: [["id", "ASC"]] });
  const active = sems.find((s) => s.status === "active");
  const [summaries, undo] = await Promise.all([
    summariesFor(sems.map((s) => s.id)),
    active ? undoState(active, sems) : null,
  ]);
  return sems.map((s) => ({
    id: s.id, name: s.name, status: s.status, start: s.startLabel, end: s.endLabel,
    routineStatus: s.routineStatus, routinePublishedAt: s.routinePublishedAt, routineChanged: s.routineStatus === "published" && !!s.routineChangedAt,
    pending: summaries.get(s.id).pending,
    ...(s === active && { undo }),
    batches: summaries.get(s.id).batches,
  }));
}

/* What starting the next semester would do, without doing it. The office
   reviews this before confirming. */
async function preview() {
  const current = await Semester.findOne({ where: { status: "active" } });
  const batches = await Batch.findAll({ where: { status: "active" }, order: [["currentLevel", "DESC"], ["name", "ASC"]] });
  const catalog = await CatalogCourse.findAll({ attributes: ["level", "credits"] });
  const pending = current ? await pendingCourseIds(current.id) : [];
  return {
    current: current && { id: current.id, name: current.name, pending: pending.length, routineStatus: current.routineStatus },
    batches: batches.map((b) => {
      const to = current ? b.currentLevel + 1 : b.currentLevel;
      const graduates = !!current && b.currentLevel >= MAX_LEVEL;
      const courses = graduates ? [] : catalog.filter((c) => c.level === to);
      return {
        id: b.id, name: b.name, from: b.currentLevel, fromLabel: levelLabel(b.currentLevel),
        graduates, to: graduates ? null : to, toLabel: graduates ? "Graduates" : levelLabel(to),
        courses: courses.length, credits: courses.reduce((n, c) => n + Number(c.credits), 0),
      };
    }),
  };
}

/* Starting the next semester never waits on late results: the current one
   moves to "grading" if reports are still pending, else "completed".
   Every running batch moves up one semester; a batch that just finished
   the 8th semester graduates. Each batch is offered the catalog courses of
   its new level, and a draft routine is generated for the office to edit
   and publish.
   Safeguard: the request must name the semester being closed (`closing`),
   which the office types in the confirmation step. */
async function startNext({ name, closing }, user) {
  if (await Semester.findOne({ where: { name } })) throw conflict("A semester with that name already exists.");
  const { routineService } = lazy();
  return sequelize.transaction(async (t) => {
    const current = await Semester.findOne({ where: { status: "active" }, transaction: t, lock: t.LOCK.UPDATE });
    if (current && (closing || "").trim().toLowerCase() !== current.name.toLowerCase()) {
      throw badRequest(`Type "${current.name}" to confirm that it ends now.`);
    }
    if (current) {
      const pending = await pendingCourseIds(current.id, t);
      await current.update({ status: pending.length ? "grading" : "completed", endLabel: monthYear() }, { transaction: t });
    }
    const s = await Semester.create({ name, status: "active", startLabel: monthYear(), endLabel: "ongoing" }, { transaction: t });
    const batches = await Batch.findAll({ where: { status: "active" }, order: [["name", "ASC"]], transaction: t });
    const moved = [];
    const graduated = [];
    for (const b of batches) {
      if (current) {
        if (b.currentLevel >= MAX_LEVEL) {
          await b.update({ status: "graduated" }, { transaction: t });
          graduated.push(b.name);
          continue;
        }
        await b.update({ currentLevel: b.currentLevel + 1 }, { transaction: t });
      }
      await snapshotBatch(s.id, b.id, b.currentLevel, t);
      await ensureOfferings(s.id, b.id, b.currentLevel, t);
      moved.push({ name: b.name, level: b.currentLevel, levelLabel: levelLabel(b.currentLevel) });
    }
    const sessions = await routineService.generateTemplate(s.id, user.id, { transaction: t });
    return { id: s.id, name: s.name, status: s.status, start: s.startLabel, end: s.endLabel, moved, graduated, sessions };
  });
}

/* Undo a start, as long as nothing has happened in the new semester yet:
   no published routine, no join requests (batch students are enrolled
   automatically, which doesn't count), no attendance, assignments,
   contents, marks, posts or extra classes, and no batch added since. */
async function undoBlockers(sem, t) {
  const inSem = "SELECT id FROM courses WHERE semester_id = :semId";
  const [n] = await sequelize.query(
    `SELECT
       (SELECT COUNT(*) FROM join_requests WHERE course_id IN (${inSem})) AS joins,
       (SELECT COUNT(*) FROM attendance_dates WHERE course_id IN (${inSem})) AS attendance,
       (SELECT COUNT(*) FROM assignments WHERE course_id IN (${inSem})) AS assignments,
       (SELECT COUNT(*) FROM contents WHERE course_id IN (${inSem})) AS contents,
       (SELECT COUNT(*) FROM announcements WHERE course_id IN (${inSem})) AS notices,
       (SELECT COUNT(*) FROM class_sessions WHERE is_extra = 1 AND course_id IN (${inSem})) AS extras,
       (SELECT COUNT(*) FROM grade_marks WHERE report_id IN (SELECT id FROM grade_reports WHERE course_id IN (${inSem}))) AS marks,
       (SELECT COUNT(*) FROM batches WHERE created_at > (SELECT created_at FROM semesters WHERE id = :semId)) AS batches`,
    { replacements: { semId: sem.id }, type: QueryTypes.SELECT, transaction: t },
  );
  const checks = [
    [sem.routineStatus === "published", "the routine was published"],
    [Number(n.joins), "students sent join requests"],
    [Number(n.attendance), "attendance was taken"],
    [Number(n.assignments), "assignments were posted"],
    [Number(n.contents), "course contents were added"],
    [Number(n.notices), "course notices were posted"],
    [Number(n.extras), "teachers added extra classes"],
    [Number(n.marks), "marks were entered"],
    [Number(n.batches), "a batch was added"],
  ];
  return checks.filter(([hit]) => hit).map(([, why]) => why);
}

async function undoState(sem, all) {
  const previous = all
    ? [...all].reverse().find((x) => x.id < sem.id) || null
    : await Semester.findOne({ where: { id: { [Op.lt]: sem.id } }, order: [["id", "DESC"]] });
  if (!previous) return { possible: false, reasons: ["there is no earlier semester to go back to"] };
  const reasons = await undoBlockers(sem);
  return { possible: reasons.length === 0, reasons, previous: previous.name };
}

async function undoStart(id) {
  return sequelize.transaction(async (t) => {
    const sem = await Semester.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!sem || sem.status !== "active") throw badRequest("Only the running semester's start can be undone.");
    const previous = await Semester.findOne({ where: { id: { [Op.lt]: sem.id } }, order: [["id", "DESC"]], transaction: t });
    if (!previous) throw badRequest("There is no earlier semester to go back to.");
    const reasons = await undoBlockers(sem, t);
    if (reasons.length) throw conflict(`It's too late to undo: ${reasons.join(", ")}.`);

    // Batches go back to the level they had in the previous semester; those
    // that graduated at this start are running again.
    const before = await SemesterBatch.findAll({ where: { semesterId: previous.id }, transaction: t });
    const now = new Set((await SemesterBatch.findAll({ where: { semesterId: sem.id }, transaction: t })).map((r) => r.batchId));
    for (const row of before) {
      const b = await Batch.findByPk(row.batchId, { transaction: t });
      if (!b) continue;
      if (now.has(b.id)) await b.update({ currentLevel: row.level }, { transaction: t });
      else if (b.status === "graduated" && row.level >= MAX_LEVEL) await b.update({ status: "active", currentLevel: row.level }, { transaction: t });
    }
    await Course.destroy({ where: { semesterId: sem.id }, transaction: t });
    await SemesterBatch.destroy({ where: { semesterId: sem.id }, transaction: t });
    await sem.destroy({ transaction: t });
    await previous.update({ status: "active", endLabel: "ongoing" }, { transaction: t });
    return { restored: previous.name, removed: sem.name };
  });
}

/* Called after a report is approved: archive grading semesters with nothing left. */
async function completeFinishedGrading() {
  const grading = await Semester.findAll({ where: { status: "grading" } });
  for (const s of grading) if ((await pendingCourseIds(s.id)).length === 0) await s.update({ status: "completed" });
}

// routine.service requires modules that require this file; load it on use.
const lazy = () => ({ routineService: require("../routine/routine.service") });

module.exports = { list, preview, startNext, undoStart, pendingCourseIds, completeFinishedGrading, batchSummaries };
