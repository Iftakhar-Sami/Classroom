const { Course, ClassSession } = require("../../models");
const { clashReasons } = require("../../utils/clash");

const to12h = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

/* Every session of a semester with its course, for clash checks. */
async function semesterSessions(semesterId) {
  const courses = await Course.findAll({ where: { semesterId }, include: [{ model: ClassSession, as: "sessions" }] });
  const out = [];
  for (const c of courses) for (const s of c.sessions) out.push({ course: c, session: s });
  return out;
}

/* Clashes of a candidate slot { courseId, day, start, end, room } against
   the rest of its semester. ignoreId skips the session being edited. */
async function findClashes(candidate, ignoreId) {
  const course = await Course.findByPk(candidate.courseId);
  if (!course) return [];
  const all = await semesterSessions(course.semesterId);
  const slot = { cancelled: false, ...candidate };
  return all
    .filter(({ session }) => session.id !== ignoreId)
    .map(({ course: other, session }) => ({ course: other, session, reasons: clashReasons(course, slot, other, session) }))
    .filter((x) => x.reasons.length)
    .map(({ course: other, session, reasons }) => ({
      courseId: other.id, code: other.code, sessionId: session.id, day: session.day, start: session.start, end: session.end, room: session.room, reasons,
      text: `${other.code} ${session.day} ${to12h(session.start)}: ${reasons.join(", ")}`,
    }));
}

/* sessionId → clash description, for every clashing session in a semester. */
async function clashTextBySession(semesterId) {
  const all = await semesterSessions(semesterId);
  const map = new Map();
  for (const a of all) {
    const lines = [];
    for (const b of all) {
      if (a.session.id === b.session.id) continue;
      const reasons = clashReasons(a.course, a.session, b.course, b.session);
      if (reasons.length) lines.push(`${b.course.code} ${b.session.day} ${to12h(b.session.start)}: ${reasons.join(", ")}`);
    }
    if (lines.length) map.set(a.session.id, lines.join("\n"));
  }
  return map;
}

module.exports = { findClashes, clashTextBySession, to12h };
