const { Op } = require("sequelize");
const { GradeReport, GradeMark, GradeQuery, ReportEvent, Enrollment, Student, Course } = require("../../models");
const { badRequest, notFound } = require("../../utils/httpError");
const { courseFor, visibleCourseIds } = require("../shared/access");
const { midtermScore } = require("../../utils/midterm");
const { completeFinishedGrading } = require("../semesters/semesters.service");

const LOCKED = ["submitted", "approved"];
const INCLUDE = [{ model: GradeMark, as: "marks" }, { model: GradeQuery, as: "queries" }, { model: ReportEvent, as: "events" }];
const METHOD_TEXT = { best: "best of the two midterms", average: "average of the two midterms", weighted: "weighted midterms" };

/* Shapes a report per viewer:
   - teacher: everything, including both midterms and student queries;
   - student: their own marks once published, and their own query;
   - admin: only the status until the report reaches the office, never the
     queries, and only the combined midterm mark (not Midterm 1 and 2, nor
     the method that combined them). */
function serialize(r, user) {
  const method = { midtermMethod: r.midtermMethod, bestWeight: r.bestWeight };
  const base = { status: r.status, returnNote: r.returnNote, ...method, marks: {}, reviews: {}, history: [] };
  const full = (m) => {
    const m1 = Number(m.midterm1);
    const m2 = Number(m.midterm2);
    return { midterm1: m1, midterm2: m2, midterm: midtermScore(m1, m2, r.midtermMethod, r.bestWeight), evaluation: Number(m.evaluation) };
  };
  const marksOf = (list, shape = full) => Object.fromEntries(list.map((m) => [m.reg, shape(m)]));
  const reviewsOf = (list) => Object.fromEntries(list.map((q) => [q.reg, { state: q.state, note: q.note, reply: q.reply || "" }]));
  const history = (r.events || []).slice().sort((a, b) => a.id - b.id).map((e) => ({ at: e.createdAt, text: e.text }));
  if (user.role === "teacher") return { ...base, marks: marksOf(r.marks || []), reviews: reviewsOf(r.queries || []), history };
  if (user.role === "student") {
    if (r.status === "draft") return base;
    return { ...base, returnNote: "", marks: marksOf((r.marks || []).filter((m) => m.reg === user.studentReg)), reviews: reviewsOf((r.queries || []).filter((q) => q.reg === user.studentReg)) };
  }
  // The office sees neither Midterm 1 and 2 nor how they were combined.
  const office = { status: r.status, returnNote: r.returnNote, marks: {}, reviews: {}, history: [] };
  if (["submitted", "approved", "returned"].includes(r.status)) {
    const officeShape = (m) => { const f = full(m); return { midterm: f.midterm, evaluation: f.evaluation }; };
    return { ...office, marks: marksOf(r.marks || [], officeShape), history: history.filter((h) => !/query|midterm/i.test(h.text)) };
  }
  return office;
}

async function report(courseId) {
  const [r] = await GradeReport.findOrCreate({ where: { courseId } });
  return GradeReport.findByPk(r.id, { include: INCLUDE });
}

/* Every semester, so teachers can revisit earlier results. */
async function all(user) {
  const ids = await visibleCourseIds(user);
  if (!ids.length) return {};
  // Four queries in all, whatever the number of courses: the reports, then
  // their marks, queries and history (a student only needs their own rows).
  let reports = await GradeReport.findAll({ where: { courseId: { [Op.in]: ids } } });
  const missing = ids.filter((id) => !reports.some((r) => r.courseId === id));
  if (missing.length) {
    for (const courseId of missing) await GradeReport.findOrCreate({ where: { courseId } });
    reports = await GradeReport.findAll({ where: { courseId: { [Op.in]: ids } } });
  }
  const reportIds = reports.map((r) => r.id);
  const mine = user.role === "student" ? { reg: user.studentReg } : {};
  const [marks, queries, events] = await Promise.all([
    GradeMark.findAll({ where: { reportId: { [Op.in]: reportIds }, ...mine } }),
    user.role === "admin" ? [] : GradeQuery.findAll({ where: { reportId: { [Op.in]: reportIds }, ...mine } }),
    user.role === "student" ? [] : ReportEvent.findAll({ where: { reportId: { [Op.in]: reportIds } } }),
  ]);
  const group = (rows) => { const m = new Map(); for (const x of rows) { if (!m.has(x.reportId)) m.set(x.reportId, []); m.get(x.reportId).push(x); } return m; };
  const [byMarks, byQueries, byEvents] = [group(marks), group(queries), group(events)];
  const out = {};
  for (const r of reports) {
    r.marks = byMarks.get(r.id) || [];
    r.queries = byQueries.get(r.id) || [];
    r.events = byEvents.get(r.id) || [];
    out[r.courseId] = serialize(r, user);
  }
  return out;
}

const log = (r, user, text) => ReportEvent.create({ reportId: r.id, actorId: user.id, text });

async function teacherReport(user, courseId) {
  const course = await courseFor(user, courseId, "teach");
  return { course, r: await report(courseId) };
}
const lockedMessage = "The report is with the IICT office (or approved). Reopen it to edit marks.";

async function setMarks(user, courseId, { reg, midterm1, midterm2, evaluation }) {
  const { r } = await teacherReport(user, courseId);
  if (LOCKED.includes(r.status)) throw badRequest(lockedMessage);
  if (!(await Enrollment.findOne({ where: { courseId, reg, status: "active" } }))) throw badRequest("That student isn't enrolled.");
  const [m] = await GradeMark.findOrCreate({ where: { reportId: r.id, reg } });
  await m.update({
    ...(midterm1 !== undefined && { midterm1 }), ...(midterm2 !== undefined && { midterm2 }), ...(evaluation !== undefined && { evaluation }),
  });
  return serialize(await report(courseId), user);
}

/* How Midterm 1 and 2 combine: best of two, average, or a weighted mix
   with the heavier weight on the better one. */
async function setMethod(user, courseId, { method, bestWeight }) {
  const { r } = await teacherReport(user, courseId);
  if (LOCKED.includes(r.status)) throw badRequest(lockedMessage);
  if (method === "weighted" && (bestWeight == null || bestWeight < 50)) throw badRequest("Give the better midterm a weight of 50% or more.");
  const changed = r.midtermMethod !== method || (method === "weighted" && r.bestWeight !== bestWeight);
  await r.update({ midtermMethod: method, ...(method === "weighted" && { bestWeight }) });
  if (changed) await log(r, user, method === "weighted" ? `Midterm: weighted ${bestWeight}% best / ${100 - bestWeight}% other` : `Midterm: ${METHOD_TEXT[method]}`);
  return serialize(await report(courseId), user);
}

/* Publishing (again) to students clears earlier queries. */
async function publish(user, courseId) {
  const { r } = await teacherReport(user, courseId);
  if (!["draft", "returned", "published"].includes(r.status)) throw badRequest("This report can't be published now.");
  await GradeQuery.destroy({ where: { reportId: r.id } });
  await r.update({ status: "published" });
  await log(r, user, "Published to students");
  return serialize(await report(courseId), user);
}

async function backToDraft(user, courseId) {
  const { r } = await teacherReport(user, courseId);
  if (!["published", "returned"].includes(r.status)) throw badRequest("Only a published or returned report can go back to draft.");
  await GradeQuery.destroy({ where: { reportId: r.id } });
  await r.update({ status: "draft" });
  await log(r, user, "Moved back to draft");
  return serialize(await report(courseId), user);
}

/* A sent or approved report (this semester or an earlier one) can be
   reopened to fix marks or attendance. It goes back to draft and has to be
   sent and approved again. */
async function reopen(user, courseId) {
  const { r } = await teacherReport(user, courseId);
  if (!LOCKED.includes(r.status)) throw badRequest("Only a sent or approved report needs reopening.");
  const was = r.status === "approved" ? "approved" : "with the IICT office";
  await r.update({ status: "draft", returnNote: "" });
  await log(r, user, `Reopened for editing by the teacher (was ${was})`);
  return serialize(await report(courseId), user);
}

async function answer(user, courseId, reg, reply) {
  const { r } = await teacherReport(user, courseId);
  const q = await GradeQuery.findOne({ where: { reportId: r.id, reg } });
  if (!q) throw notFound("No query from this student.");
  await q.update({ state: "answered", reply });
  const st = await Student.findByPk(reg);
  await log(r, user, `Answered ${st?.name || reg}'s query`);
  return serialize(await report(courseId), user);
}

/* The teacher sends the final report (grades + attendance) to the office.
   Open queries don't block it. */
async function send(user, courseId) {
  const { r } = await teacherReport(user, courseId);
  if (!["published", "returned"].includes(r.status)) throw badRequest("Publish the marks to students before sending the final report.");
  await r.update({ status: "submitted", returnNote: "" });
  await log(r, user, "Final report sent to the IICT office");
  return serialize(await report(courseId), user);
}

async function raiseQuery(user, courseId, note) {
  await courseFor(user, courseId);
  const r = await report(courseId);
  if (!["published", "returned"].includes(r.status)) throw badRequest("Queries are open only while marks are published.");
  const [q, created] = await GradeQuery.findOrCreate({ where: { reportId: r.id, reg: user.studentReg }, defaults: { note } });
  if (!created) await q.update({ note, state: "query", reply: null });
  await log(r, user, `${user.name} raised a query`);
  return serialize(await report(courseId), user);
}

async function officeReport(courseId) {
  if (!(await Course.findByPk(courseId))) throw notFound("Course not found.");
  const r = await report(courseId);
  if (r.status !== "submitted") throw badRequest("This report isn't waiting for approval.");
  return r;
}

async function approve(user, courseId) {
  const r = await officeReport(courseId);
  await r.update({ status: "approved" });
  await log(r, user, "Approved by the IICT office");
  await completeFinishedGrading();
  return serialize(await report(courseId), user);
}

async function giveBack(user, courseId, note) {
  const r = await officeReport(courseId);
  await r.update({ status: "returned", returnNote: note });
  await log(r, user, `Returned to teacher: ${note}`);
  return serialize(await report(courseId), user);
}

module.exports = { all, setMarks, setMethod, publish, backToDraft, reopen, answer, send, raiseQuery, approve, giveBack };
