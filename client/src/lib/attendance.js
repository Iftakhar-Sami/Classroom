export function attendancePct(courseId, reg, attendanceData) {
  const at = attendanceData[courseId];
  if (!at) return null;
  const arr = at.log[reg] || [];
  if (arr.length === 0) return null;
  return Math.round((arr.filter(Boolean).length / arr.length) * 100);
}

/* IICT attendance rule: below 50% a student may not sit the exam and gets 0.
   From 50% each 5% step is worth one mark: 60% → 3, 65% → 4 … 95% and above → 10.
   (50–54% → 1 and 55–59% → 2 follow the same 5% steps.) */
export const EXAM_MIN_ATTENDANCE = 50;

export function attendanceMark10(pct) {
  if (pct == null || pct < EXAM_MIN_ATTENDANCE) return 0;
  return Math.min(10, Math.floor((pct - EXAM_MIN_ATTENDANCE) / 5) + 1);
}

export const notEligible = (pct) => pct != null && pct < EXAM_MIN_ATTENDANCE;

export const ATTENDANCE_SCALE_TEXT = "Below 50%: not eligible for the exam (0) · 50%: 1 · 55%: 2 · 60%: 3 · 65%: 4 · 70%: 5 · 75%: 6 · 80%: 7 · 85%: 8 · 90%: 9 · 95%+: 10";
