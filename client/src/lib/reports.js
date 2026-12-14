import { attendanceMark10, attendancePct } from "./attendance";
import { downloadCSV } from "./helpers";

/* How Midterm 1 and 2 (each out of 20) become one midterm mark. Mirrors
   server/src/utils/midterm.js. */
export const MIDTERM_METHODS = [
  { id: "best", label: "Best one out of two" },
  { id: "average", label: "Average of two" },
  { id: "weighted", label: "Assign weight yourself" },
];

export function midtermScore(m1, m2, method = "best", bestWeight = 60) {
  const a = Number(m1) || 0;
  const b = Number(m2) || 0;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  let v;
  if (method === "average") v = (a + b) / 2;
  else if (method === "weighted") { const w = Math.min(100, Math.max(50, Number(bestWeight) || 50)); v = (hi * w + lo * (100 - w)) / 100; }
  else v = hi;
  return Math.round(v * 10) / 10;
}

export const methodText = (g) => g.midtermMethod === "weighted"
  ? `Weighted: ${g.bestWeight}% best, ${100 - g.bestWeight}% other`
  : (MIDTERM_METHODS.find((m) => m.id === g.midtermMethod) || MIDTERM_METHODS[0]).label;

const round1 = (n) => Math.round(n * 10) / 10;

/* Builds the rows of a course's final report (marks + attendance). The
   office only receives the combined midterm, so midterm1/2 may be missing. */
export function reportRows(course, g, attendanceData) {
  return course.students.filter((s) => s.status === "active").map((s) => {
    const row = g.marks[s.reg] || {};
    const midterm1 = row.midterm1 ?? 0;
    const midterm2 = row.midterm2 ?? 0;
    const midterm = row.midterm1 !== undefined || row.midterm2 !== undefined ? midtermScore(midterm1, midterm2, g.midtermMethod, g.bestWeight) : row.midterm ?? 0;
    const evaluation = row.evaluation ?? 0;
    const pct = attendancePct(course.id, s.reg, attendanceData);
    const attMark = attendanceMark10(pct);
    return { ...s, midterm1, midterm2, midterm, evaluation, pct, attMark, total: round1(midterm + evaluation + attMark), review: g.reviews[s.reg] };
  });
}

export function exportReportCSV(course, rows, { withMidterms = true } = {}) {
  const headers = ["Registration No", "Name", ...(withMidterms ? ["Midterm 1 (20)", "Midterm 2 (20)"] : []), "Midterm (20)", "Evaluation (10)", "Attendance %", "Attendance (10)", "Total (40)"];
  downloadCSV(`${course.code.replace(/\s/g, "")}-final-report.csv`, headers, rows.map((r) => [r.reg, r.name, ...(withMidterms ? [r.midterm1, r.midterm2] : []), r.midterm, r.evaluation, r.pct ?? "", r.attMark, r.total]));
}
