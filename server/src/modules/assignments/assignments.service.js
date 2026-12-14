const { Op } = require("sequelize");
const path = require("path");
const { Assignment, Submission } = require("../../models");
const { badRequest, forbidden, notFound } = require("../../utils/httpError");
const { courseFor, visibleCourseIds } = require("../shared/access");
const config = require("../../config");

function serializeSubmission(s, { showMarks }) {
  return {
    id: s.id, reg: s.reg, file: s.file, hasFile: !!s.filePath, comment: s.comment, at: s.submittedAt, late: s.late,
    mark: showMarks && s.mark != null ? Number(s.mark) : undefined, feedback: showMarks ? s.feedback || "" : undefined,
  };
}

/* Teachers get every submission of their courses; students only their own,
   and their mark and feedback only after the teacher publishes marks. */
function serialize(a, user) {
  const subs = {};
  for (const s of a.submissions || []) {
    if (user.role === "student" && s.reg !== user.studentReg) continue;
    subs[s.reg] = serializeSubmission(s, { showMarks: user.role !== "student" || a.marksPublished });
  }
  return {
    id: a.id, courseId: a.courseId, by: a.createdById, title: a.title, instructions: a.instructions, due: a.due,
    total: a.total, allowLate: a.allowLate, attachment: a.attachment, hasFile: !!a.filePath, marksPublished: a.marksPublished, createdAt: a.createdAt,
    submissions: subs,
  };
}

/* Every semester, so teachers can still mark (and students still see)
   assignments of earlier semesters. */
async function list(user) {
  const ids = await visibleCourseIds(user);
  const rows = await Assignment.findAll({ where: { courseId: { [Op.in]: ids } }, include: [{ model: Submission, as: "submissions" }], order: [["due", "ASC"]] });
  return rows.map((a) => serialize(a, user));
}

/* Assignments stay on the Assignments page; they aren't posted as notices. */
async function create(user, data, file) {
  const course = await courseFor(user, data.courseId, "teach");
  const a = await Assignment.create({
    courseId: course.id, createdById: user.id, title: data.title, instructions: data.instructions, due: data.due,
    total: data.total, allowLate: data.allowLate, attachment: file ? file.originalname : null, filePath: file ? file.filename : null,
  });
  a.submissions = [];
  return serialize(a, user);
}

async function load(id) {
  const a = await Assignment.findByPk(id, { include: [{ model: Submission, as: "submissions" }] });
  if (!a) throw notFound("Assignment not found.");
  return a;
}

async function setMarksPublished(user, id, marksPublished) {
  const a = await load(id);
  await courseFor(user, a.courseId, "teach");
  await a.update({ marksPublished });
  return serialize(a, user);
}

async function submit(user, id, { comment }, file) {
  const a = await load(id);
  await courseFor(user, a.courseId);
  if (!file) throw badRequest("Attach your file.");
  const late = new Date() > new Date(a.due);
  if (late && !a.allowLate) throw badRequest("The deadline has passed and late submissions are closed.");
  const existing = a.submissions.find((s) => s.reg === user.studentReg);
  if (existing && existing.mark != null) throw badRequest("This submission is already marked.");
  const data = { file: file.originalname, filePath: file.filename, comment: comment || "", submittedAt: new Date(), late };
  if (existing) await existing.update(data);
  else await Submission.create({ ...data, assignmentId: a.id, reg: user.studentReg });
  return serialize(await load(id), user);
}

async function mark(user, id, reg, { mark: value, feedback }) {
  const a = await load(id);
  await courseFor(user, a.courseId, "teach");
  if (value != null && value > a.total) throw badRequest(`Mark can't be more than ${a.total}.`);
  const s = a.submissions.find((x) => x.reg === reg);
  if (!s) throw notFound("No submission from this student.");
  await s.update({ ...(value !== undefined && { mark: value }), ...(feedback !== undefined && { feedback }) });
  return serialize(await load(id), user);
}

async function assignmentFile(user, id) {
  const a = await load(id);
  await courseFor(user, a.courseId);
  if (!a.filePath) throw notFound("File not found.");
  return { path: path.join(config.uploadDir, a.filePath), name: a.attachment };
}

async function submissionFile(user, submissionId) {
  const s = await Submission.findByPk(submissionId, { include: [{ model: Assignment, as: "assignment" }] });
  if (!s || !s.filePath) throw notFound("File not found.");
  if (user.role === "student") { if (s.reg !== user.studentReg) throw forbidden(); }
  else await courseFor(user, s.assignment.courseId, "teach");
  return { path: path.join(config.uploadDir, s.filePath), name: s.file };
}

module.exports = { list, create, setMarksPublished, submit, mark, assignmentFile, submissionFile };
