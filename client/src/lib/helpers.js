import { useState, useEffect } from "react";
import { INSTITUTE } from "./constants";

export const ordinal = (n) => { const s = ["th", "st", "nd", "rd"]; const v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
export const levelLabel = (n) => `${ordinal(n)} semester`;

export function initialsOf(name) {
  return name.replace(/^(Dr\.|Prof\.)\s*/i, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

export function parseRegs(text) {
  return Array.from(new Set(text.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean)));
}

export function futureDate(daysFromNow, h = 23, m = 59) {
  const d = new Date(); d.setDate(d.getDate() + daysFromNow); d.setHours(h, m, 0, 0); return d;
}

export function to12h(t) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, "0")} ${period}`;
}

export function courseTag(course, role) {
  if (!course) return INSTITUTE.short;
  return role === "teacher" ? course.title : course.code;
}

/* Which courses a given role can see. Admin sees all, a teacher only the
   courses assigned to them, a student only the ones they're enrolled in. */
export function scopeCourses(courses, role, teacherId) {
  if (role === "student") return courses.filter((c) => c.students.some((s) => s.status === "active")) // the API only sends a student their own enrollment;
  if (role === "teacher") return courses.filter((c) => c.teacherId === teacherId);
  return courses;
}

export function studentLabel(s) {
  return `${s.name} (${s.reg})`;
}

export function downloadCSV(filename, headers, rows) {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function useCountdown(target) {
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  if (!target) return null;
  const diff = target.getTime() - Date.now();
  if (diff <= 0) return "overdue";
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hrs = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  return days > 0 ? `${days}d ${hrs}h` : `${hrs}h ${mins}m`;
}

/* Re-renders the caller every `ms` so countdowns stay live. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/* Everything with a deadline for this user in the running semester:
   assignments plus exam notices that carry a date. */
export function deadlineItems({ role, courses, assignments, submissions, announcements, myReg }) {
  const ids = new Set(courses.map((c) => c.id));
  const items = [];
  for (const a of assignments) {
    if (!ids.has(a.courseId)) continue;
    const course = courses.find((c) => c.id === a.courseId);
    const subs = submissions[a.id] || {};
    const active = course.students.filter((s) => s.status === "active");
    items.push({
      key: `a${a.id}`, kind: "assignment", title: a.title, due: a.due, from: a.createdAt, course, allowLate: a.allowLate,
      mine: role === "student" ? subs[myReg] || null : undefined,
      submitted: role === "teacher" ? active.filter((s) => subs[s.reg]).length : undefined, total: role === "teacher" ? active.length : undefined,
    });
  }
  for (const n of announcements) {
    if (!n.due || n.category !== "exam" || (n.courseId && !ids.has(n.courseId))) continue;
    items.push({ key: `n${n.id}`, kind: "exam", title: n.title, due: n.due, from: n.createdAt ? new Date(n.createdAt) : null, course: courses.find((c) => c.id === n.courseId) || null, note: n.description });
  }
  return items.sort((x, y) => x.due - y.due);
}

/*  ASSIGNMENTS — teacher creates & marks, students submit                 */
export function fmtWhen(d) {
  return d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function submissionState(a, sub) {
  if (sub) return sub.late ? "late" : "submitted";
  return a.due.getTime() < Date.now() ? "missing" : "pending";
}

/* University emails are <10-digit reg>@<domain>; the reg is the first 10 digits. */
export const STUDENT_EMAIL_DOMAIN = import.meta.env.VITE_STUDENT_EMAIL_DOMAIN || "student.iict.edu";
export const studentEmail = (reg) => `${reg}@${STUDENT_EMAIL_DOMAIN}`;

/* "14 Dec 2026, 3:05 PM" — for history entries that must show when they happened. */
export function fmtDateTime(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value || "");
  return d.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}
