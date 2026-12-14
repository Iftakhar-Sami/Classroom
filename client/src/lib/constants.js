import { C } from "../theme/tokens";

export const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

/* Institute identity — this build is scoped to a single institute. */
export const INSTITUTE = { short: "IICT", name: "Institute of Information & Communication Technology", app: "IICT Classroom" };

export const DESIGNATIONS = ["Professor", "Associate Professor", "Assistant Professor", "Lecturer", "Adjunct Faculty"];

export const REPORT_STAGES = [
  { id: "draft", label: "Draft" },
  { id: "published", label: "Published to students" },
  { id: "submitted", label: "With IICT office" },
  { id: "approved", label: "Approved" },
];

export const STATUS_PILL = {
  draft: { label: "Draft", bg: C.greyTint, text: C.greyText },
  published: { label: "Published to students", bg: C.amberTint, text: C.amber },
  returned: { label: "Returned to teacher", bg: C.pinkTint, text: C.pink },
  submitted: { label: "Awaiting approval", bg: C.purpleTint, text: C.purpleText },
  approved: { label: "Approved", bg: C.greenTint, text: C.green },
};

export const isLocked = (g) => g && (g.status === "submitted" || g.status === "approved");

/*  SUPER ADMIN — final results (the "center point" for every report)      */
/* The office only cares whether a report has arrived. How students checked
   their marks stays between the teacher and the students. */
export const ADMIN_PILL = {
  notsent: { label: "Not sent yet", bg: C.greyTint, text: C.greyText },
  returned: { label: "Returned to teacher", bg: C.pinkTint, text: C.pink },
  submitted: { label: "Awaiting approval", bg: C.purpleTint, text: C.purpleText },
  approved: { label: "Approved", bg: C.greenTint, text: C.green },
};

export const adminStatus = (g) => (g && ADMIN_PILL[g.status] && g.status !== "draft" ? g.status : "notsent");

/* Courses whose report still needs approval before their semester can be archived. */
export const needsReport = (c) => c.students.some((s) => s.status === "active");

export const pendingIn = (semId, courses, grades) => courses.filter((c) => c.semesterId === semId && needsReport(c) && grades[c.id]?.status !== "approved");

export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8];
export const INTERNSHIP_LEVEL = 8;

/* Standard class slots of the generalized routine (same as the server's template). */
/* Routine time axis helpers: minutes since midnight, the hours a routine
   shows (at least 9:00–17:00, widened to fit every class), and lanes for
   classes that overlap. */
export const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export function timeRange(sessions) {
  let from = 9 * 60;
  let to = 17 * 60;
  for (const s of sessions) {
    from = Math.min(from, Math.floor(toMin(s.start) / 60) * 60);
    to = Math.max(to, Math.ceil(toMin(s.end) / 60) * 60);
  }
  return { from, to };
}
/* → { lanes: n, of: Map(session.id → lane index) } */
export function laneLayout(list) {
  const lanes = [];
  const of = new Map();
  for (const s of [...list].sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end))) {
    let i = lanes.findIndex((end) => end <= s.start);
    if (i < 0) { i = lanes.length; lanes.push(s.end); } else lanes[i] = s.end;
    of.set(s.id, i);
  }
  return { lanes: Math.max(1, lanes.length), of };
}
export const hourMarks = ({ from, to }) => Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export const SUB_PILL = {
  submitted: { label: "Submitted", bg: C.greenTint, text: C.green },
  late: { label: "Submitted late", bg: C.amberTint, text: C.amber },
  missing: { label: "Missing", bg: C.redTint, text: C.red },
  pending: { label: "Not submitted", bg: C.greyTint, text: C.greyText },
};

export const TODAY_NAME = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];

export const TODAY_LABEL = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
