const { Op } = require("sequelize");
const path = require("path");
const {
  Course, Batch, User, ClassSession, Enrollment, Student, Content, RoutineHide, Semester, JoinRequest,
} = require("../../models");
const { notFound, badRequest, forbidden } = require("../../utils/httpError");
const { activeSemester, visibleCourseIds, courseFor, touchRoutine } = require("../shared/access");
const { clashTextBySession } = require("../routine/clash.service");
const { serializeCourse, serializeContent } = require("./courses.serializer");
const config = require("../../config");

/* The has-many parts load in their own query each (separate), so a course
   with many students, classes and contents doesn't multiply into one huge
   joined result. */
const FULL = [
  { model: Batch, as: "batch" },
  { model: Semester, as: "semester", attributes: ["id", "status", "routineStatus"] },
  { model: User, as: "teacher", attributes: ["id", "name", "designation"] },
  { model: ClassSession, as: "sessions", separate: true, order: [["id", "ASC"]] },
  { model: Enrollment, as: "enrollments", separate: true, order: [["id", "ASC"]], include: [{ model: Student, as: "student", attributes: ["reg", "name"] }] },
  { model: JoinRequest, as: "joinRequests", attributes: ["id", "status", "courseId"], separate: true },
  { model: Content, as: "contents", separate: true, order: [["id", "ASC"]] },
];

async function serializeMany(user, courses) {
  const clash = new Map();
  if (user.role !== "student") {
    const maps = await Promise.all([...new Set(courses.map((c) => c.semesterId))].map((semId) => clashTextBySession(semId)));
    for (const m of maps) for (const [k, v] of m) clash.set(k, v);
  }
  const hides = user.role === "student" ? await RoutineHide.findAll({ where: { userId: user.id } }) : [];
  const hidden = new Set(hides.map((h) => h.sessionId));
  return courses.map((c) => serializeCourse(c, user, { clashText: clash, hidden }));
}

/* Every course the user may see, in every semester. The client keeps the
   running semester for day-to-day pages and offers earlier ones as history. */
async function list(user) {
  const ids = await visibleCourseIds(user);
  const courses = await Course.findAll({ where: { id: { [Op.in]: ids } }, include: FULL, order: [["level", "ASC"], ["code", "ASC"]] });
  return serializeMany(user, courses);
}

async function getOne(user, id) {
  await courseFor(user, id);
  const c = await Course.findByPk(id, { include: FULL });
  return (await serializeMany(user, [c]))[0];
}

/* Students find a course of the running semester by its title and ask its
   teacher to let them in. */
async function search(user, q) {
  const sem = await activeSemester();
  if (!sem) return [];
  const rows = await Course.findAll({
    where: { semesterId: sem.id, title: { [Op.like]: `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%` }, kind: { [Op.ne]: "internship" } },
    include: [{ model: Batch, as: "batch" }, { model: User, as: "teacher", attributes: ["id", "name", "designation"] }],
    order: [["title", "ASC"]],
    limit: 20,
  });
  const ids = rows.map((c) => c.id);
  const enrolled = new Set((await Enrollment.findAll({ where: { reg: user.studentReg, status: "active", courseId: { [Op.in]: ids } } })).map((e) => e.courseId));
  const pending = new Set((await JoinRequest.findAll({ where: { reg: user.studentReg, status: "pending", courseId: { [Op.in]: ids } } })).map((r) => r.courseId));
  return rows.map((c) => ({
    id: c.id, code: c.code, title: c.title, credits: Number(c.credits), batch: c.batch?.name, level: c.level,
    teacherName: c.teacher?.name || null, teacherDesignation: c.teacher?.designation || null, semester: sem.name,
    myStatus: enrolled.has(c.id) ? "enrolled" : pending.has(c.id) ? "pending" : "none",
  }));
}

/* The office assigns (or clears) the teacher of one course offering. */
async function setTeacher(user, id, teacherId) {
  const c = await Course.findByPk(id);
  if (!c) throw notFound("Course not found.");
  if (teacherId != null) {
    const t = await User.findOne({ where: { id: teacherId, role: "teacher" } });
    if (!t) throw badRequest("That teacher does not exist.");
    if (t.status !== "active") throw badRequest(`${t.name}'s account is suspended.`);
  }
  await c.update({ teacherId: teacherId ?? null });
  await touchRoutine(c.semesterId);
  return getOne(user, id);
}

/* Course contents (teacher only). */
async function addContent(user, courseId, data, file) {
  await courseFor(user, courseId, "teach");
  const x = await Content.create({
    courseId, title: data.title, body: data.body, published: data.published,
    attachment: file ? file.originalname : null, filePath: file ? file.filename : null,
  });
  return serializeContent(x);
}
async function contentOwned(user, contentId) {
  const x = await Content.findByPk(contentId);
  if (!x) throw notFound("Content not found.");
  await courseFor(user, x.courseId, "teach");
  return x;
}
async function setContentPublished(user, contentId, published) {
  const x = await contentOwned(user, contentId);
  await x.update({ published });
  return serializeContent(x);
}
async function publishMany(user, courseId, ids) {
  await courseFor(user, courseId, "teach");
  await Content.update({ published: true }, { where: { courseId, id: { [Op.in]: ids } } });
  return getOne(user, courseId);
}
async function contentFile(user, contentId) {
  const x = await Content.findByPk(contentId);
  if (!x || !x.filePath) throw notFound("File not found.");
  await courseFor(user, x.courseId);
  if (user.role === "student" && !x.published) throw forbidden();
  return { path: path.join(config.uploadDir, x.filePath), name: x.attachment };
}

module.exports = {
  FULL, list, getOne, search, setTeacher, addContent, setContentPublished, publishMany, contentFile, serializeMany,
};
