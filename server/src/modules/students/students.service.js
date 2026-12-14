const fs = require("fs");
const { Op } = require("sequelize");
const {
  Student, Batch, User, Course, SemesterBatch, Semester, ClassSession, Enrollment, GradeMark, GradeReport, AttendanceDate, Assignment, Content, sequelize,
} = require("../../models");
const { notFound, conflict, badRequest } = require("../../utils/httpError");
const { levelLabel } = require("../../utils/levels");
const { readStudentFile } = require("../../utils/rosterImport");
const { activeSemester } = require("../shared/access");
const { snapshotBatch, ensureOfferings, enrollStudent } = require("../courses/offerings.service");
const { touchRoutine } = require("../shared/access");

/* ---------- Students (always inside a batch) ---------- */

const serialize = (s) => ({ reg: s.reg, name: s.name, batch: s.batch?.name, batchId: s.batchId, status: s.status, hasAccount: !!s.account });
const INCLUDE = [{ model: Batch, as: "batch" }, { model: User, as: "account", attributes: ["id"] }];

async function findBatch(id, t) {
  const b = await Batch.findByPk(id, { transaction: t });
  if (!b) throw badRequest("That batch does not exist.");
  return b;
}

const list = async ({ batchId } = {}) => (await Student.findAll({ where: batchId ? { batchId } : {}, include: INCLUDE, order: [["reg", "ASC"]] })).map(serialize);

async function get(reg) {
  const s = await Student.findByPk(reg, { include: INCLUDE });
  if (!s) throw notFound("Student not found.");
  return s;
}

/* A student added to a batch is enrolled in the batch's running courses. */
async function create(data) {
  if (await Student.findByPk(data.reg)) throw conflict(`${data.reg} is already in a batch.`);
  const b = await findBatch(data.batchId);
  if (b.status === "graduated") throw badRequest(`${b.name} has graduated.`);
  await sequelize.transaction(async (t) => {
    await Student.create({ reg: data.reg, name: data.name, batchId: data.batchId, status: "active" }, { transaction: t });
    await enrollStudent(data.reg, data.batchId, t);
  });
  return serialize(await get(data.reg));
}

/* Adds many students to one batch and skips regs that already exist. */
async function addMany(batchId, students, t) {
  let added = 0;
  const skipped = [];
  for (const s of students) {
    if (await Student.findByPk(s.reg, { transaction: t })) { skipped.push(s.reg); continue; }
    await Student.create({ reg: s.reg, name: s.name, batchId, status: "active" }, { transaction: t });
    await enrollStudent(s.reg, batchId, t);
    added++;
  }
  return { added, skipped };
}

async function remove(reg) {
  const s = await get(reg);
  await s.destroy();
}

/* ---------- Batches ---------- */

async function serializeBatch(b) {
  const students = await Student.findAll({ where: { batchId: b.id }, include: [{ model: User, as: "account", attributes: ["id"] }], attributes: ["reg", "status"] });
  return {
    id: b.id, name: b.name, session: b.session, level: b.currentLevel, levelLabel: levelLabel(b.currentLevel), status: b.status,
    studentCount: students.length, activeCount: students.filter((s) => s.status === "active").length,
    accountCount: students.filter((s) => s.account).length, createdAt: b.createdAt,
  };
}

async function listBatches() {
  const rows = await Batch.findAll({ order: [["name", "DESC"]] });
  return Promise.all(rows.map(serializeBatch));
}

/* A file on disk is only needed while it's read. */
async function readAndDiscard(file) {
  try {
    const out = await readStudentFile(file);
    if (!out.students.length) throw badRequest(`No students found in ${file.originalname}. Each row needs a 10-digit registration number and a name.`);
    return out;
  } catch (e) {
    if (e.status === 400) throw badRequest(e.message);
    throw badRequest(`Couldn't read ${file.originalname}. Upload a .csv file or a text-based (not scanned) .pdf.`);
  } finally {
    fs.promises.unlink(file.path).catch(() => {});
  }
}

/* A new batch starts in the 1st semester of the running semester: it is
   offered the 1st-semester courses and gets its own block in the draft
   routine. Its student list comes from the uploaded CSV or PDF. */
async function createBatch(user, { name, session, confirm }, file) {
  if (await Batch.findOne({ where: { name } })) {
    if (file) fs.promises.unlink(file.path).catch(() => {});
    throw conflict("That batch already exists.");
  }
  // Safeguard: the office retypes the batch name in the confirmation step.
  if ((confirm || "").trim().toLowerCase() !== name.trim().toLowerCase()) {
    if (file) fs.promises.unlink(file.path).catch(() => {});
    throw badRequest(`Type "${name}" to confirm the new batch.`);
  }
  const parsed = file ? await readAndDiscard(file) : { students: [], problems: [] };
  const { routineService } = lazy();
  return sequelize.transaction(async (t) => {
    const b = await Batch.create({ name, session, currentLevel: 1, status: "active" }, { transaction: t });
    const imported = await addMany(b.id, parsed.students, t);
    const sem = await activeSemester({ transaction: t });
    let courses = 0;
    if (sem) {
      await snapshotBatch(sem.id, b.id, 1, t);
      courses = (await ensureOfferings(sem.id, b.id, 1, t)).length;
      await routineService.generateTemplate(sem.id, user.id, { batchId: b.id, transaction: t });
    }
    return { batch: await serializeBatch(b), ...imported, problems: parsed.problems, courses, semester: sem?.name || null };
  });
}

/* What adding a batch would do, without doing it: the students read from
   the file (and which are already in another batch), and the courses and
   semester it starts in. Nothing is saved. */
async function previewBatch({ name, session }, file) {
  const taken = !!(await Batch.findOne({ where: { name } }));
  const parsed = file ? await readAndDiscard(file) : { students: [], problems: [] };
  const existing = parsed.students.length
    ? await Student.findAll({ where: { reg: { [Op.in]: parsed.students.map((s) => s.reg) } }, include: [{ model: Batch, as: "batch" }] })
    : [];
  const elsewhere = new Map(existing.map((s) => [s.reg, s.batch?.name || "another batch"]));
  const sem = await activeSemester();
  const courses = sem ? await require("../../models").CatalogCourse.findAll({ where: { level: 1 }, order: [["code", "ASC"]] }) : [];
  return {
    name, session, taken,
    students: parsed.students.map((s) => ({ ...s, inBatch: elsewhere.get(s.reg) || null })),
    newStudents: parsed.students.filter((s) => !elsewhere.has(s.reg)).length,
    problems: parsed.problems,
    semester: sem?.name || null,
    courses: courses.map((c) => ({ code: c.code, title: c.title, credits: Number(c.credits) })),
  };
}

async function importStudents(batchId, file) {
  if (!file) throw badRequest("Attach a .csv or .pdf file.");
  const b = await Batch.findByPk(batchId);
  if (!b) { fs.promises.unlink(file.path).catch(() => {}); throw notFound("Batch not found."); }
  const parsed = await readAndDiscard(file);
  const imported = await sequelize.transaction((t) => addMany(b.id, parsed.students, t));
  return { batch: await serializeBatch(b), ...imported, problems: parsed.problems };
}

/* ---------- Removing a batch added by mistake ----------
   Only while nothing depends on it: it has no history in an earlier
   semester, none of its students has signed up, and its courses have no
   attendance, assignments, contents or marks yet. Removing it deletes its
   students, its course offerings and their routine classes. */
async function removalCheck(id) {
  const b = await Batch.findByPk(id);
  if (!b) throw notFound("Batch not found.");
  const regs = (await Student.findAll({ where: { batchId: b.id }, attributes: ["reg"] })).map((s) => s.reg);
  const courses = (await Course.findAll({ where: { batchId: b.id }, attributes: ["id"] })).map((c) => c.id);
  const inCourses = { courseId: { [Op.in]: courses.length ? courses : [0] } };
  const active = await activeSemester();
  const pastTerms = await SemesterBatch.count({ where: { batchId: b.id, ...(active && { semesterId: { [Op.ne]: active.id } }) } });
  const reports = (await GradeReport.findAll({ where: inCourses, attributes: ["id"] })).map((r) => r.id);
  const checks = [
    [b.status === "graduated", "it has graduated"],
    [pastTerms, "it has records from earlier semesters"],
    [regs.length && (await User.count({ where: { studentReg: { [Op.in]: regs } } })), "some of its students have signed up"],
    [await AttendanceDate.count({ where: inCourses }), "attendance was taken in its courses"],
    [await Assignment.count({ where: inCourses }), "its courses have assignments"],
    [await Content.count({ where: inCourses }), "its courses have contents"],
    [reports.length && (await GradeMark.count({ where: { reportId: { [Op.in]: reports } } })), "marks were entered"],
  ];
  const sessions = await ClassSession.count({ where: inCourses });
  return {
    b,
    result: {
      id: b.id, name: b.name,
      possible: checks.every(([hit]) => !hit),
      reasons: checks.filter(([hit]) => hit).map(([, why]) => why),
      willDelete: { students: regs.length, courses: courses.length, sessions },
    },
  };
}

async function removeBatch(id, { confirm }) {
  const { b, result } = await removalCheck(id);
  if (!result.possible) throw conflict(`${b.name} can't be removed: ${result.reasons.join(", ")}.`);
  if ((confirm || "").trim() !== b.name) throw badRequest(`Type "${b.name}" exactly to remove it.`);
  await sequelize.transaction(async (t) => {
    const courses = await Course.findAll({ where: { batchId: b.id }, transaction: t });
    const semIds = [...new Set(courses.map((c) => c.semesterId))];
    await Course.destroy({ where: { batchId: b.id }, transaction: t });
    await SemesterBatch.destroy({ where: { batchId: b.id }, transaction: t });
    const regs = (await Student.findAll({ where: { batchId: b.id }, attributes: ["reg"], transaction: t })).map((x) => x.reg);
    if (regs.length) {
      await Enrollment.destroy({ where: { reg: { [Op.in]: regs } }, transaction: t });
      await require("../../models").JoinRequest.destroy({ where: { reg: { [Op.in]: regs } }, transaction: t });
    }
    await Student.destroy({ where: { batchId: b.id }, transaction: t });
    await b.destroy({ transaction: t });
    for (const sid of semIds) await touchRoutine(sid, t);
  });
  return { removed: b.name };
}

const lazy = () => ({ routineService: require("../routine/routine.service") });

module.exports = { list, create, remove, listBatches, previewBatch, createBatch, importStudents, removalCheck: async (id) => (await removalCheck(id)).result, removeBatch };
