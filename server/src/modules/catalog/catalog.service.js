const { Op } = require("sequelize");
const { CatalogCourse, Course, SemesterBatch, GradeReport, GradeMark, AttendanceDate, Assignment, Content, JoinRequest, sequelize } = require("../../models");
const { badRequest, conflict, notFound } = require("../../utils/httpError");
const { INTERNSHIP_LEVEL } = require("../../utils/levels");
const { activeSemester, touchRoutine } = require("../shared/access");
const { offer } = require("../courses/offerings.service");

const serialize = (c) => ({ id: c.id, level: c.level, code: c.code, title: c.title, credits: Number(c.credits), kind: c.kind });

const list = async () => (await CatalogCourse.findAll({ order: [["level", "ASC"], ["id", "ASC"]] })).map(serialize);

/* The 8th semester (internship and viva voce) is not edited here. */
function guardLevel(level) {
  if (level === INTERNSHIP_LEVEL) throw badRequest("The 8th semester (internship and viva voce) can't be changed.");
}

/* A code can repeat only with a different title (SWE06** Option / Option Lab). */
const sameCourse = (code, title, t) => CatalogCourse.findOne({ where: { code, title }, transaction: t });

/* Adding a course to a level also offers it, in the running semester, to
   the batch that is at that level. */
async function create(data) {
  guardLevel(data.level);
  if (await sameCourse(data.code, data.title)) throw conflict(`${data.code} ${data.title} is already in the course list.`);
  return sequelize.transaction(async (t) => serialize(await addToCatalog(data, t)));
}

/* Adds a catalog course and offers it to the running batches at its level. */
async function addToCatalog(data, t) {
  const cc = await CatalogCourse.create(data, { transaction: t });
  const sem = await activeSemester({ transaction: t });
  if (sem) {
    const rows = await SemesterBatch.findAll({ where: { semesterId: sem.id, level: cc.level }, transaction: t });
    for (const sb of rows) {
      const n = await Course.count({ where: { semesterId: sem.id, batchId: sb.batchId }, transaction: t });
      await offer(sem.id, sb.batchId, cc, n, t);
    }
    if (rows.length) await touchRoutine(sem.id, t);
  }
  return cc;
}

/* Code, title and credit changes reach this semester's offerings too;
   earlier semesters keep what they ran with. */
async function update(id, data) {
  const cc = await CatalogCourse.findByPk(id);
  if (!cc) throw notFound("Course not found.");
  guardLevel(cc.level);
  if (data.level) guardLevel(data.level);
  const code = data.code ?? cc.code, title = data.title ?? cc.title;
  if ((code !== cc.code || title !== cc.title) && (await sameCourse(code, title))) throw conflict(`${code} ${title} is already in the course list.`);
  await cc.update(data);
  const sem = await activeSemester();
  if (sem) {
    const patch = {};
    for (const k of ["code", "title", "credits", "kind"]) if (data[k] !== undefined) patch[k] = data[k];
    if (Object.keys(patch).length) await Course.update(patch, { where: { semesterId: sem.id, catalogCourseId: cc.id } });
  }
  return serialize(cc);
}

/* Removing a course drops this semester's offerings that nobody joined yet.
   Offerings already in use, and every earlier semester, are kept. */
async function remove(id) {
  const cc = await CatalogCourse.findByPk(id);
  if (!cc) throw notFound("Course not found.");
  guardLevel(cc.level);
  await sequelize.transaction((t) => removeFromCatalog(cc, t));
}

/* Drops the running semester's offerings of a catalog course that aren't in
   use yet, then the catalog course. Offerings in use and every earlier
   semester keep their own copy of code, title and credits. Returns how many
   offerings were kept. */
async function removeFromCatalog(cc, t) {
  const sem = await activeSemester({ transaction: t });
  let kept = 0;
  if (sem) {
    const offered = await Course.findAll({ where: { semesterId: sem.id, catalogCourseId: cc.id }, transaction: t });
    for (const c of offered) {
      // Students are enrolled automatically, so only real work keeps it:
      // attendance, assignments, contents, marks or a student from another batch.
      const where = { courseId: c.id };
      const report = await GradeReport.findOne({ where, transaction: t });
      const used = (await AttendanceDate.count({ where, transaction: t }))
        || (await Assignment.count({ where, transaction: t }))
        || (await Content.count({ where, transaction: t }))
        || (report && (await GradeMark.count({ where: { reportId: report.id }, transaction: t })))
        || (await JoinRequest.count({ where: { ...where, status: "approved" }, transaction: t }));
      if (!used) { await c.destroy({ transaction: t }); await touchRoutine(sem.id, t); } else kept++;
    }
  }
  await Course.update({ catalogCourseId: null }, { where: { catalogCourseId: cc.id }, transaction: t });
  await cc.destroy({ transaction: t });
  return kept;
}

module.exports = { list, create, update, remove, serialize, addToCatalog, removeFromCatalog };
