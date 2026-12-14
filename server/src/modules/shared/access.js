const { Op } = require("sequelize");
const { Semester, Course, Enrollment } = require("../../models");
const { notFound, forbidden, badRequest } = require("../../utils/httpError");

const activeSemester = (opts = {}) => Semester.findOne({ where: { status: "active" }, ...opts });

/* Semesters whose courses are still "open": the active one plus any that
   ended but are still waiting on final results. */
async function openSemesterIds() {
  const sems = await Semester.findAll({ where: { status: { [Op.in]: ["active", "grading"] } }, attributes: ["id"] });
  return sems.map((s) => s.id);
}

/* Course ids a user may see, across every semester unless semesterIds is
   given. Admin: all. Teacher: courses assigned to them (this and earlier
   semesters). Student: courses with an active enrollment. */
async function visibleCourseIds(user, { semesterIds } = {}) {
  const where = semesterIds ? { semesterId: { [Op.in]: semesterIds } } : {};
  if (user.role === "admin") return (await Course.findAll({ where, attributes: ["id"] })).map((c) => c.id);
  if (user.role === "teacher") return (await Course.findAll({ where: { ...where, teacherId: user.id }, attributes: ["id"] })).map((c) => c.id);
  const enrolled = await Enrollment.findAll({ where: { reg: user.studentReg, status: "active" }, attributes: ["courseId"] });
  const ids = enrolled.map((e) => e.courseId);
  if (!semesterIds) return ids;
  return (await Course.findAll({ where: { ...where, id: { [Op.in]: ids } }, attributes: ["id"] })).map((c) => c.id);
}

/* Loads a course and checks the user may use it.
   mode "read": admin, its teacher, or an enrolled student.
   mode "teach": only its assigned teacher. */
async function courseFor(user, courseId, mode = "read") {
  const course = await Course.findByPk(courseId);
  if (!course) throw notFound("Course not found.");
  if (mode === "teach") {
    if (user.role !== "teacher" || course.teacherId !== user.id) throw forbidden("Only the course teacher can do this.");
    return course;
  }
  if (user.role === "admin") return course;
  if (user.role === "teacher" && course.teacherId === user.id) return course;
  if (user.role === "student") {
    const e = await Enrollment.findOne({ where: { courseId: course.id, reg: user.studentReg, status: "active" } });
    if (e) return course;
  }
  throw forbidden("You don't have access to this course.");
}

async function requireActiveSemester(course) {
  const sem = await Semester.findByPk(course.semesterId);
  if (!sem || sem.status !== "active") throw badRequest("This course isn't part of the running semester.");
  return sem;
}

/* After the office changes a published routine, flag it so the office knows
   to publish it again. */
async function touchRoutine(semesterId, t) {
  const sem = await Semester.findByPk(semesterId, { transaction: t });
  if (sem && sem.routineStatus === "published") await sem.update({ routineChangedAt: new Date() }, { transaction: t });
}

module.exports = { activeSemester, openSemesterIds, visibleCourseIds, courseFor, requireActiveSemester, touchRoutine };
