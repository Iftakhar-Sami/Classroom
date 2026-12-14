const config = require("../config");

const EXAM_MIN = config.attendance.examMinimum;

/* IICT rule: below 50% the student may not sit the exam and gets 0.
   From 50% every 5% step is one mark: 60% → 3, 65% → 4 … 95%+ → 10. */
function attendanceMark10(pct) {
  if (pct == null || pct < EXAM_MIN) return 0;
  return Math.min(10, Math.floor((pct - EXAM_MIN) / 5) + 1);
}
const notEligible = (pct) => pct != null && pct < EXAM_MIN;
function percentage(marks) {
  if (!marks.length) return null;
  return Math.round((marks.filter(Boolean).length / marks.length) * 100);
}

module.exports = { EXAM_MIN, attendanceMark10, notEligible, percentage };
