const { Op } = require("sequelize");
const path = require("path");
const { Announcement, Course, User } = require("../../models");
const { badRequest, forbidden, notFound } = require("../../utils/httpError");
const { courseFor, visibleCourseIds, openSemesterIds } = require("../shared/access");
const config = require("../../config");

const serialize = (a) => ({
  id: a.id, from: a.isOffice ? "admin" : a.authorId, authorName: a.isOffice ? "IICT office" : a.author?.name,
  courseId: a.courseId, audience: a.audience || "all", category: a.category, title: a.title, description: a.description,
  attachment: a.attachment, hasFile: !!a.filePath, due: a.due, createdAt: a.createdAt,
  postedHoursAgo: Math.max(0, Math.floor((Date.now() - new Date(a.createdAt).getTime()) / 3600000)),
});

/* Admin: only the office's own notices.
   Teacher: their own posts plus office notices (institute-wide or for their courses).
   Student: office institute-wide notices plus anything for their enrolled courses.
   Office notices reach only their audience (everybody, teachers or students). */
async function list(user) {
  let where;
  if (user.role === "admin") where = { isOffice: true };
  else {
    const ids = await visibleCourseIds(user, { semesterIds: await openSemesterIds() });
    const forMe = { [Op.in]: ["all", user.role === "teacher" ? "teachers" : "students"] };
    const officeOr = { isOffice: true, [Op.or]: [{ courseId: null, audience: forMe }, { courseId: { [Op.in]: ids } }] };
    where = user.role === "teacher"
      ? { [Op.or]: [{ authorId: user.id }, officeOr] }
      : { [Op.or]: [{ courseId: null, isOffice: true, audience: forMe }, { courseId: { [Op.in]: ids } }] };
  }
  const rows = await Announcement.findAll({ where, include: [{ model: User, as: "author", attributes: ["id", "name"] }], order: [["createdAt", "DESC"]] });
  return rows.map(serialize);
}

async function create(user, data, file) {
  if (user.role === "teacher") {
    if (!data.courseId) throw badRequest("Pick one of your courses.");
    await courseFor(user, data.courseId, "teach");
  }
  // The office posts institute-wide notices to everybody, teachers or students.
  const office = user.role === "admin";
  const a = await Announcement.create({
    authorId: user.id, isOffice: office, courseId: office ? null : data.courseId, audience: office ? data.audience || "all" : "all", category: data.category,
    title: data.title, description: data.description, due: data.due || null,
    attachment: file ? file.originalname : null, filePath: file ? file.filename : null,
  });
  return serialize(a);
}

async function remove(user, id) {
  const a = await Announcement.findByPk(id);
  if (!a) throw notFound("Notice not found.");
  if (a.authorId !== user.id) throw forbidden("You can only delete your own notices.");
  await a.destroy();
}

async function file(user, id) {
  const a = await Announcement.findByPk(id);
  if (!a || !a.filePath) throw notFound("File not found.");
  const visible = (await list(user)).some((x) => x.id === a.id);
  if (!visible) throw forbidden();
  return { path: path.join(config.uploadDir, a.filePath), name: a.attachment };
}

module.exports = { list, create, remove, file, serialize };
