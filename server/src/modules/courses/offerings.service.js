const { Op, QueryTypes } = require("sequelize");
const { Course, CatalogCourse, SemesterBatch, GradeReport, Enrollment, Student, Semester, sequelize } = require("../../models");

/* Records that a batch is at `level` during a semester. */
async function snapshotBatch(semesterId, batchId, level, t) {
  const [row, created] = await SemesterBatch.findOrCreate({ where: { semesterId, batchId }, defaults: { level }, transaction: t });
  if (!created && row.level !== level) await row.update({ level }, { transaction: t });
  return row;
}

/* Offers every catalog course of `level` to the batch in that semester
   (skipping ones already offered). Each offering gets its grade report.
   Returns the new courses. */
async function ensureOfferings(semesterId, batchId, level, t) {
  const catalog = await CatalogCourse.findAll({ where: { level }, order: [["id", "ASC"]], transaction: t });
  const existing = await Course.findAll({ where: { semesterId, batchId }, attributes: ["catalogCourseId"], transaction: t });
  const have = new Set(existing.map((c) => c.catalogCourseId));
  const created = [];
  let i = existing.length;
  for (const cc of catalog) {
    if (have.has(cc.id)) continue;
    const c = await offer(semesterId, batchId, cc, i++, t);
    created.push(c);
  }
  return created;
}

async function offer(semesterId, batchId, cc, colorIndex, t) {
  const c = await Course.create({
    semesterId, batchId, catalogCourseId: cc.id, level: cc.level, code: cc.code, title: cc.title, credits: cc.credits, kind: cc.kind, colorIndex: colorIndex % 4,
  }, { transaction: t });
  await GradeReport.create({ courseId: c.id }, { transaction: t });
  await enrollBatch(c, t);
  return c;
}

/* ---------- Automatic enrolment ----------
   A batch's students take every course offered to their batch in the
   running semester, so they are enrolled automatically: when a course is
   offered, when a student is added or imported, and (backfill) for anyone
   still missing. A student who was dropped from a course stays dropped.
   Join requests are only for courses of other batches (e.g. a retake). */

async function enrollRegs(courseId, regs, t) {
  if (!regs.length) return 0;
  const have = new Set((await Enrollment.findAll({ where: { courseId, reg: { [Op.in]: regs } }, attributes: ["reg"], transaction: t })).map((e) => e.reg));
  const missing = regs.filter((r) => !have.has(r));
  if (missing.length) await Enrollment.bulkCreate(missing.map((reg) => ({ courseId, reg, status: "active", joinedAt: new Date() })), { transaction: t });
  return missing.length;
}

/* Every active student of the course's batch joins the course. */
async function enrollBatch(course, t) {
  const regs = (await Student.findAll({ where: { batchId: course.batchId, status: "active" }, attributes: ["reg"], transaction: t })).map((s) => s.reg);
  return enrollRegs(course.id, regs, t);
}

/* A student joins every running-semester course of their batch. */
async function enrollStudent(reg, batchId, t) {
  const sem = await Semester.findOne({ where: { status: "active" }, transaction: t });
  if (!sem) return 0;
  const courses = await Course.findAll({ where: { semesterId: sem.id, batchId }, attributes: ["id"], transaction: t });
  let n = 0;
  for (const c of courses) n += await enrollRegs(c.id, [reg], t);
  return n;
}

/* Fills in anything missing in the running semester (run on start-up).
   One query finds every missing place, so start-up stays quick. */
async function backfillEnrollments(t) {
  const missing = await sequelize.query(
    `SELECT c.id AS courseId, st.reg AS reg
     FROM courses c
     JOIN semesters sem ON sem.id = c.semester_id AND sem.status = 'active'
     JOIN students st ON st.batch_id = c.batch_id AND st.status = 'active'
     LEFT JOIN enrollments e ON e.course_id = c.id AND e.reg = st.reg
     WHERE e.id IS NULL`,
    { type: QueryTypes.SELECT, transaction: t },
  );
  if (missing.length) await Enrollment.bulkCreate(missing.map(({ courseId, reg }) => ({ courseId, reg, status: "active", joinedAt: new Date() })), { transaction: t });
  return missing.length;
}

module.exports = { snapshotBatch, ensureOfferings, offer, enrollBatch, enrollStudent, backfillEnrollments };
