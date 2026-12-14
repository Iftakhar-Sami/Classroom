const { Op } = require("sequelize");
const { enrollStudent } = require("../courses/offerings.service");
const { Course, Enrollment, JoinRequest, Student, Semester, Batch, User, sequelize } = require("../../models");
const { badRequest, notFound, conflict, forbidden } = require("../../utils/httpError");
const { relative } = require("../../utils/format");

const serializeRequest = (r) => ({
  id: r.id, reg: r.reg, name: r.name, courseId: r.courseId, status: r.status,
  courseCode: r.course?.code, courseTitle: r.course?.title, courseBatch: r.course?.batch?.name,
  teacherName: r.course?.teacher?.name || null, studentBatch: r.studentBatch || null,
  at: relative(r.createdAt), createdAt: r.createdAt, decidedAt: r.decidedAt,
});

async function enroll(courseId, reg, t) {
  const [e] = await Enrollment.findOrCreate({ where: { courseId, reg }, defaults: { status: "active", joinedAt: new Date() }, transaction: t });
  if (e.status !== "active") await e.update({ status: "active", joinedAt: new Date() }, { transaction: t });
}

/* A student picks a course of the running semester (found by its title)
   and asks to join. The course teacher decides; the office isn't involved. */
async function requestJoin(user, courseId) {
  const reg = user.studentReg;
  const course = await Course.findByPk(courseId, { include: [{ model: Semester, as: "semester" }, { model: User, as: "teacher", attributes: ["id", "name"] }] });
  if (!course || course.semester.status !== "active") throw notFound("That course isn't offered this semester.");
  if (course.kind === "internship") throw badRequest("The internship isn't joined from here.");
  if (await Enrollment.findOne({ where: { courseId: course.id, reg, status: "active" } })) throw conflict(`You're already in ${course.code}.`);
  if (await JoinRequest.findOne({ where: { courseId: course.id, reg, status: "pending" } })) throw conflict(`Your request to join ${course.code} is already waiting for the teacher.`);
  const student = await Student.findByPk(reg);
  const req = await JoinRequest.create({ courseId: course.id, reg, name: student?.name || user.name });
  return {
    outcome: "requested",
    course: { id: course.id, code: course.code, title: course.title, teacherName: course.teacher?.name || null },
    request: serializeRequest({ ...req.get(), course }),
  };
}

const INCLUDE = [{
  model: Course, as: "course", attributes: ["id", "code", "title", "teacherId", "batchId"],
  include: [{ model: Batch, as: "batch", attributes: ["name"] }, { model: User, as: "teacher", attributes: ["id", "name"] }],
}];

/* Student: their own requests. Teacher: requests for the courses they teach. */
async function listRequests(user) {
  let where = {};
  if (user.role === "student") where = { reg: user.studentReg };
  if (user.role === "teacher") {
    const mine = await Course.findAll({ where: { teacherId: user.id }, attributes: ["id"] });
    where = { courseId: { [Op.in]: mine.map((c) => c.id) } };
  }
  const rows = await JoinRequest.findAll({ where, include: INCLUDE, order: [["createdAt", "DESC"]] });
  const students = user.role === "teacher"
    ? new Map((await Student.findAll({ where: { reg: { [Op.in]: rows.map((r) => r.reg) } }, include: [{ model: Batch, as: "batch" }] })).map((s) => [s.reg, s.batch?.name]))
    : new Map();
  return rows.map((r) => serializeRequest(Object.assign(r, { studentBatch: students.get(r.reg) })));
}

/* The course teacher approves or declines. Approving enrolls the student; a
   student who isn't in any batch yet is added to the course's batch. */
async function decide(user, id, approve) {
  return sequelize.transaction(async (t) => {
    const r = await JoinRequest.findByPk(id, { include: INCLUDE, transaction: t, lock: t.LOCK.UPDATE });
    if (!r) throw notFound("Request not found.");
    if (r.course.teacherId !== user.id) throw forbidden("Only the course teacher can decide on this request.");
    if (r.status !== "pending") throw badRequest("This request was already decided.");
    await r.update({ status: approve ? "approved" : "declined", decidedById: user.id, decidedAt: new Date() }, { transaction: t });
    if (approve) {
      const st = await Student.findByPk(r.reg, { transaction: t });
      if (!st) {
        // Joining the batch brings the rest of the batch's courses with it.
        await Student.create({ reg: r.reg, name: r.name, batchId: r.course.batchId, status: "active" }, { transaction: t });
        await enrollStudent(r.reg, r.course.batchId, t);
      }
      await enroll(r.courseId, r.reg, t);
    }
    return serializeRequest(r);
  });
}

module.exports = { requestJoin, listRequests, decide, enroll };
