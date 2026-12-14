const { initialsOf, dayMonth } = require("../../utils/format");
const { levelLabel } = require("../../utils/levels");

/* Shapes a course for one viewer. Mirrors the visibility rules:
   - the admin sees only the main routine (no teacher extras);
   - a teacher sees the main routine plus their own extras;
   - students see published contents only;
   - teachers and students see main sessions only once the routine is published. */
function serializeCourse(c, user, { clashText = new Map(), hidden = new Set() } = {}) {
  const routinePublished = c.semester?.routineStatus === "published";
  const sessions = (c.sessions || [])
    .filter((s) => {
      if (!s.isExtra) return user.role === "admin" || routinePublished;
      if (user.role === "admin") return false;
      if (user.role === "teacher") return s.createdById === user.id;
      return true;
    })
    .sort((a, b) => a.day.localeCompare(b.day) || a.start.localeCompare(b.start))
    .map((s) => ({
      id: s.id, day: s.day, start: s.start, end: s.end, room: s.room, cancelled: s.cancelled, cancelReason: s.cancelReason,
      by: s.isExtra ? s.createdById : "admin",
      clash: user.role === "student" ? null : clashText.get(s.id) || null,
      hidden: hidden.has(s.id),
    }));

  const out = {
    id: c.id, semesterId: c.semesterId, catalogCourseId: c.catalogCourseId, code: c.code, title: c.title,
    batch: c.batch?.name, batchId: c.batchId, level: c.level, levelLabel: levelLabel(c.level), kind: c.kind,
    credits: Number(c.credits), teacherId: c.teacherId,
    teacherName: c.teacher?.name || null, teacherDesignation: c.teacher?.designation || null, initials: initialsOf(c.title), colorIndex: c.colorIndex,
    sessions,
  };
  const enrollments = (c.enrollments || []).map((e) => ({
    reg: e.reg, name: e.student?.name || e.reg, status: e.status, joinedAt: dayMonth(e.joinedAt),
  }));
  out.studentCount = enrollments.filter((e) => e.status === "active").length;
  if (user.role === "student") {
    out.students = enrollments.filter((e) => e.reg === user.studentReg);
    out.contents = (c.contents || []).filter((x) => x.published).map(serializeContent);
  } else {
    out.students = enrollments;
    out.pendingRequests = (c.joinRequests || []).filter((r) => r.status === "pending").length;
    out.contents = user.role === "teacher" ? (c.contents || []).map(serializeContent) : [];
  }
  return out;
}

function serializeContent(x) {
  return { id: x.id, title: x.title, body: x.body, attachment: x.attachment, hasFile: !!x.filePath, published: x.published };
}

module.exports = { serializeCourse, serializeContent };
