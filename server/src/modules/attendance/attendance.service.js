const { Op } = require("sequelize");
const { AttendanceDate, AttendanceMark, Enrollment, GradeReport } = require("../../models");
const { badRequest, notFound } = require("../../utils/httpError");
const { courseFor, visibleCourseIds } = require("../shared/access");
const { dayMonth } = require("../../utils/format");
const { percentage, attendanceMark10, notEligible } = require("../../utils/attendance");

/* { dates: ["22 Jul", …], dateIds, isoDates, log: { reg: [true, false, …] } }
   for many courses at once: three queries whatever the number of courses
   (a student only loads their own marks). */
async function sheets(courseIds, user) {
  const out = {};
  if (!courseIds.length) return out;
  const inCourses = { courseId: { [Op.in]: courseIds } };
  const own = user.role === "student" ? { reg: user.studentReg } : {};
  const [dates, enrolled] = await Promise.all([
    AttendanceDate.findAll({ where: inCourses, order: [["date", "ASC"], ["id", "ASC"]], raw: true }),
    Enrollment.findAll({ where: { ...inCourses, ...own }, attributes: ["courseId", "reg"], order: [["id", "ASC"]], raw: true }),
  ]);
  const present = new Set();
  if (dates.length) {
    const marks = await AttendanceMark.findAll({ where: { attendanceDateId: { [Op.in]: dates.map((d) => d.id) }, present: true, ...own }, attributes: ["attendanceDateId", "reg"], raw: true });
    for (const m of marks) present.add(`${m.attendanceDateId}:${m.reg}`);
  }
  for (const id of courseIds) {
    const ds = dates.filter((d) => d.courseId === id);
    const regs = enrolled.filter((e) => e.courseId === id).map((e) => e.reg);
    const log = {};
    const summary = {};
    for (const reg of regs) {
      log[reg] = ds.map((d) => present.has(`${d.id}:${reg}`));
      const pct = percentage(log[reg]);
      summary[reg] = { pct, mark: attendanceMark10(pct), notEligible: notEligible(pct) };
    }
    out[id] = { dates: ds.map((d) => dayMonth(d.date)), dateIds: ds.map((d) => d.id), isoDates: ds.map((d) => d.date), log, summary };
  }
  return out;
}

const sheet = async (courseId, user) => (await sheets([Number(courseId)], user))[Number(courseId)];

/* Every semester: teachers keep editing earlier semesters' sheets. */
async function all(user) {
  return sheets(await visibleCourseIds(user), user);
}

/* Attendance is part of the final report, so it locks once the report is
   sent. Earlier semesters stay editable; to change a sent or approved
   report the teacher reopens it first (Grades page). */
async function editableCourse(user, courseId) {
  const course = await courseFor(user, courseId, "teach");
  const report = await GradeReport.findOne({ where: { courseId } });
  if (report && ["submitted", "approved"].includes(report.status)) throw badRequest("The final report was sent, so attendance is locked. Reopen the report from Grades to edit it.");
  return course;
}

async function addDate(user, courseId, date) {
  await editableCourse(user, courseId);
  const iso = date || new Date().toISOString().slice(0, 10);
  const [, created] = await AttendanceDate.findOrCreate({ where: { courseId, date: iso } });
  if (!created) throw badRequest("That date is already on the sheet.");
  return sheet(courseId, user);
}

async function removeDate(user, courseId, dateId) {
  await editableCourse(user, courseId);
  const d = await AttendanceDate.findOne({ where: { id: dateId, courseId } });
  if (!d) throw notFound("Date not found.");
  await d.destroy();
  return sheet(courseId, user);
}

async function setMark(user, courseId, { dateId, reg, present }) {
  await editableCourse(user, courseId);
  const d = await AttendanceDate.findOne({ where: { id: dateId, courseId } });
  if (!d) throw notFound("Date not found.");
  if (!(await Enrollment.findOne({ where: { courseId, reg, status: "active" } }))) throw badRequest("That student isn't enrolled.");
  const [m] = await AttendanceMark.findOrCreate({ where: { attendanceDateId: dateId, reg }, defaults: { present } });
  if (m.present !== present) await m.update({ present });
  return sheet(courseId, user);
}

module.exports = { sheet, sheets, all, addDate, removeDate, setMark };
