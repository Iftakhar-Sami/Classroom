const path = require("path");
const crypto = require("crypto");
const { Op } = require("sequelize");
const { Room, ClassSession, Course, Announcement, RoutineHide, Semester, Batch, User, Enrollment, Student, SemesterBatch, sequelize } = require("../../models");
const { notFound, forbidden, badRequest, HttpError } = require("../../utils/httpError");
const { courseFor, activeSemester, touchRoutine } = require("../shared/access");
const { findClashes, clashTextBySession } = require("./clash.service");
const { buildTemplate, seededRandom } = require("../../utils/routineTemplate");
const { writeRoutinePdf } = require("../../utils/routinePdf");
const { levelLabel } = require("../../utils/levels");
const config = require("../../config");

async function activeCourse(courseId) {
  const course = await Course.findByPk(courseId, { include: [{ model: Semester, as: "semester" }] });
  if (!course) throw notFound("Course not found.");
  if (course.semester.status !== "active") throw badRequest("Routine changes are only for the active semester.");
  return course;
}

/* Who may add a session to a course: the admin (main routine) or the
   course's teacher (an extra session). */
async function assertCanAdd(user, course) {
  if (user.role === "admin") return;
  if (user.role === "teacher" && course.teacherId === user.id) return;
  throw forbidden("You can only add sessions to your own courses.");
}

/* Edit or delete: the admin edits main sessions, a teacher their own extras. */
function canEdit(user, session) {
  if (user.role === "admin") return !session.isExtra;
  return user.role === "teacher" && session.isExtra && session.createdById === user.id;
}

/* Cancel or reinstate: the admin for main sessions, the course teacher for
   any session of their course. */
function canCancel(user, session, course) {
  if (user.role === "admin") return !session.isExtra;
  return user.role === "teacher" && course.teacherId === user.id;
}

/* A class's room must come from the institute's room list. A session that
   keeps the room it already had is fine even if that room was removed. */
async function assertRoom(room, current) {
  if (current && current.toLowerCase() === room.toLowerCase()) return;
  if (!(await Room.findOne({ where: { name: room } }))) throw badRequest(`${room} isn't in the room list. Pick a room from the list, or ask the IICT office to add it.`);
}

async function rejectOnClash(candidate, ignoreId, force) {
  const clashes = await findClashes(candidate, ignoreId);
  if (clashes.length && !force) throw new HttpError(409, "This slot clashes with other classes.", { clashes });
  return clashes;
}

const check = (body) => findClashes(body, body.ignoreId);

async function create(user, { courseId, day, start, end, room, force }) {
  const course = await activeCourse(courseId);
  await assertCanAdd(user, course);
  await assertRoom(room);
  await rejectOnClash({ courseId, day, start, end, room }, undefined, force);
  const s = await ClassSession.create({ courseId, day, start, end, room, createdById: user.id, isExtra: user.role !== "admin" });
  if (user.role === "admin") await touchRoutine(course.semesterId);
  return s;
}

async function loadSession(id) {
  const s = await ClassSession.findByPk(id);
  if (!s) throw notFound("Session not found.");
  const course = await activeCourse(s.courseId);
  return { s, course };
}

async function update(user, id, { day, start, end, room, force }) {
  const { s, course } = await loadSession(id);
  if (!canEdit(user, s)) throw forbidden("You can't edit this session.");
  await assertRoom(room, s.room);
  await rejectOnClash({ courseId: s.courseId, day, start, end, room }, s.id, force);
  await s.update({ day, start, end, room });
  if (!s.isExtra) await touchRoutine(course.semesterId);
  return s;
}

async function remove(user, id) {
  const { s, course } = await loadSession(id);
  if (!canEdit(user, s)) throw forbidden("You can't delete this session.");
  await s.destroy();
  if (!s.isExtra) await touchRoutine(course.semesterId);
}

/* Cancelling or reinstating posts a notice to the course automatically. */
async function setCancelled(user, id, cancelled, reason = "") {
  const { s, course } = await loadSession(id);
  if (!canCancel(user, s, course)) throw forbidden("You can't cancel this session.");
  await s.update({ cancelled, cancelReason: cancelled ? reason : "" });
  await Announcement.create({
    authorId: user.id, isOffice: user.role === "admin", courseId: course.id, category: "notice",
    title: `Class ${cancelled ? "cancelled" : "reinstated"} — ${course.title} (${s.day})`,
    description: cancelled ? reason : "The earlier cancellation has been undone.",
  });
  return s;
}

/* Students can hide a class from their own routine view. */
async function setHidden(user, id, hidden) {
  const s = await ClassSession.findByPk(id, { include: [{ model: Course, as: "course" }] });
  if (!s) throw notFound("Session not found.");
  const ids = await studentCourseIds(user, s.course.semesterId);
  if (!ids.includes(s.courseId)) throw forbidden("That class isn't in your routine.");
  if (hidden) await RoutineHide.findOrCreate({ where: { userId: user.id, sessionId: id } });
  else await RoutineHide.destroy({ where: { userId: user.id, sessionId: id } });
}

/* ---------- The routine as each role sees it ---------- */

/* A student's routine: every course of their own batch this semester, plus
   any other course they joined (for example a retake with another batch). */
async function studentCourseIds(user, semesterId) {
  const st = await Student.findByPk(user.studentReg);
  const own = st ? await Course.findAll({ where: { semesterId, batchId: st.batchId }, attributes: ["id"] }) : [];
  const joined = await Enrollment.findAll({
    where: { reg: user.studentReg, status: "active" },
    include: [{ model: Course, as: "course", where: { semesterId }, attributes: ["id"] }],
  });
  return [...new Set([...own.map((c) => c.id), ...joined.map((e) => e.courseId)])];
}

const semesterInfo = (sem) => sem && ({
  id: sem.id, name: sem.name, status: sem.status, routineStatus: sem.routineStatus, publishedAt: sem.routinePublishedAt,
  changedSincePublish: sem.routineStatus === "published" && !!sem.routineChangedAt,
});

/* Admin: the generalized routine of every batch (main sessions only).
   Teacher: their own courses, once the routine is published, plus their extras.
   Student: their batch's courses and the courses they joined, once
   published, plus extras of courses they joined. */
async function view(user) {
  const sem = await activeSemester();
  if (!sem) return { semester: null, published: false, batches: [], sessions: [] };
  const published = sem.routineStatus === "published";
  let courseWhere = { semesterId: sem.id };
  let joinedIds = new Set();
  if (user.role === "teacher") courseWhere.teacherId = user.id;
  if (user.role === "student") {
    const ids = await studentCourseIds(user, sem.id);
    courseWhere.id = { [Op.in]: ids };
    joinedIds = new Set((await Enrollment.findAll({ where: { reg: user.studentReg, status: "active", courseId: { [Op.in]: ids } } })).map((e) => e.courseId));
  }
  // Independent lookups run side by side (one round trip to the database).
  const [courses, clash, hidden] = await Promise.all([
    Course.findAll({
      where: courseWhere,
      include: [{ model: ClassSession, as: "sessions" }, { model: Batch, as: "batch" }, { model: User, as: "teacher", attributes: ["id", "name"] }],
    }),
    user.role === "student" ? new Map() : clashTextBySession(sem.id),
    user.role === "student" ? RoutineHide.findAll({ where: { userId: user.id } }).then((rows) => new Set(rows.map((h) => h.sessionId))) : new Set(),
  ]);
  const sessions = [];
  for (const c of courses) {
    for (const s of c.sessions) {
      if (!s.isExtra && user.role !== "admin" && !published) continue;
      if (s.isExtra) {
        if (user.role === "admin") continue;
        if (user.role === "teacher" && s.createdById !== user.id) continue;
        if (user.role === "student" && !joinedIds.has(c.id)) continue;
      }
      sessions.push({
        id: s.id, courseId: c.id, code: c.code, title: c.title, batch: c.batch?.name, batchId: c.batchId, level: c.level,
        teacherId: c.teacherId, teacherName: c.teacher?.name || null,
        day: s.day, start: s.start, end: s.end, room: s.room, cancelled: s.cancelled, cancelReason: s.cancelReason,
        extra: s.isExtra, by: s.isExtra ? s.createdById : "admin", clash: clash.get(s.id) || null, hidden: hidden.has(s.id),
        joined: user.role === "student" ? joinedIds.has(c.id) : undefined,
      });
    }
  }
  sessions.sort((a, b) => a.day.localeCompare(b.day) || a.start.localeCompare(b.start));
  const levels = await SemesterBatch.findAll({ where: { semesterId: sem.id }, include: [{ model: Batch, as: "batch" }], order: [["level", "DESC"]] });
  let batches = levels.map((l) => ({ id: l.batchId, name: l.batch.name, level: l.level, levelLabel: levelLabel(l.level) }));
  if (user.role !== "admin") batches = batches.filter((b) => sessions.some((s) => s.batchId === b.id) || courses.some((c) => c.batchId === b.id));
  return { semester: semesterInfo(sem), published, batches, sessions };
}

/* ---------- Template and publishing (IICT office) ---------- */

/* Rebuilds the main routine of a semester from the course list. With
   batchId, only that batch is (re)built around the other batches' classes. */
async function generateTemplate(semesterId, actorId, { batchId, random, transaction: t } = {}) {
  const where = { semesterId, ...(batchId && { batchId }) };
  const courses = await Course.findAll({ where, transaction: t });
  await ClassSession.destroy({ where: { courseId: { [Op.in]: courses.map((c) => c.id) }, isExtra: false }, transaction: t });
  // Work around what stays: teachers' extra sessions, and with batchId the
  // other batches' classes.
  const rebuilt = new Set(courses.map((c) => c.id));
  const others = (await ClassSession.findAll({
    where: { cancelled: false },
    include: [{ model: Course, as: "course", where: { semesterId } }],
    transaction: t,
  })).filter((s) => s.isExtra || !rebuilt.has(s.courseId));
  const occupied = others.map((s) => ({ day: s.day, start: s.start, end: s.end, room: s.room, batchId: s.course.batchId, teacherId: s.course.teacherId }));
  const rooms = await Room.findAll({ transaction: t });
  if (!rooms.length) throw badRequest("Add rooms to the room list first. The routine takes every class's room from it.");
  const names = (kind) => rooms.filter((r) => r.kind === kind).map((r) => r.name).sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
  const slots = buildTemplate(
    courses.map((c) => ({ id: c.id, batchId: c.batchId, level: c.level, kind: c.kind, credits: c.credits, teacherId: c.teacherId, code: c.code })),
    occupied,
    { classrooms: names("classroom"), labs: names("lab"), random },
  );
  await ClassSession.bulkCreate(slots.map((s) => ({ ...s, createdById: actorId, isExtra: false })), { transaction: t });
  await touchRoutine(semesterId, t);
  return slots.length;
}

/* Regenerating shuffles days, times and rooms, so each click gives a new
   layout. `seed` makes a shuffle reproducible (tests). */
async function regenerate(user, { seed } = {}) {
  const sem = await activeSemester();
  if (!sem) throw badRequest("Start a semester first.");
  const random = seededRandom(Number.isInteger(seed) ? seed : Date.now() ^ Math.floor(Math.random() * 1e9));
  const count = await sequelize.transaction((t) => generateTemplate(sem.id, user.id, { random, transaction: t }));
  return { sessions: count, routine: await view(user) };
}

/* A PDF of the routine as it stands now (the office's draft), to check
   before publishing. → { path, name } of a temporary file. */
async function draftPdf(user) {
  const sem = await activeSemester();
  if (!sem) throw badRequest("Start a semester first.");
  const data = await view(user);
  const file = path.join(require("os").tmpdir(), `routine-draft-${crypto.randomBytes(6).toString("hex")}.pdf`);
  await writeRoutinePdf(file, { semesterName: `${sem.name}${sem.routineStatus === "published" && !sem.routineChangedAt ? "" : " (draft)"}`, batches: data.batches, sessions: data.sessions });
  return { path: file, name: `routine-${sem.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-draft.pdf` };
}

/* Publishing makes the routine visible to teachers and students and posts
   it as a PDF notice from the IICT office. Publishing again posts the
   updated PDF. */
async function publish(user) {
  const sem = await activeSemester();
  if (!sem) throw badRequest("Start a semester first.");
  const data = await view(user);
  if (!data.sessions.length) throw badRequest("The routine has no classes yet.");
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.pdf`;
  await writeRoutinePdf(path.join(config.uploadDir, fileName), { semesterName: sem.name, batches: data.batches, sessions: data.sessions });
  await require("../../utils/fileStore").save(fileName);
  const again = sem.routineStatus === "published";
  await sem.update({ routineStatus: "published", routinePublishedAt: new Date(), routineChangedAt: null });
  const slug = sem.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const notice = await Announcement.create({
    authorId: user.id, isOffice: true, courseId: null, category: "routine",
    title: `${again ? "Updated class" : "Class"} routine — ${sem.name}`,
    description: again
      ? `The class routine for ${sem.name} has been updated. The new version is attached and is already in your Routine page.`
      : `The class routine for ${sem.name} is out. It's attached here and is now in your Routine page.`,
    attachment: `routine-${slug}.pdf`, filePath: fileName,
  });
  return { noticeId: notice.id, routine: await view(user) };
}

module.exports = { draftPdf, check, create, update, remove, setCancelled, setHidden, view, generateTemplate, regenerate, publish, studentCourseIds };
