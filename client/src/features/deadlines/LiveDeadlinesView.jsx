import React, { useState } from "react";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { TopBar } from "../../components/layout";
import { Card, GhostButton } from "../../components/ui";
import { deadlineItems, fmtWhen, scopeCourses, useNow } from "../../lib/helpers";
import { C, RADIUS, SP, inputStyle, labelCaps, serif } from "../../theme/tokens";

const HOUR = 3600000;
const DAY = 24 * HOUR;
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/* "2d 4h", "5h 10m", "12m" */
function span(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m % 60}m`;
  return `${m % 60}m`;
}
function bucketOf(item, now) {
  const due = item.due.getTime();
  if (due < now) return "overdue";
  const today = startOfDay(now);
  if (due < today + DAY) return "today";
  if (due < today + 2 * DAY) return "tomorrow";
  if (due < today + 7 * DAY) return "week";
  return "later";
}
const BUCKETS = [
  { id: "overdue", label: "Overdue", color: C.red },
  { id: "today", label: "Today", color: C.pink },
  { id: "tomorrow", label: "Tomorrow", color: C.amber },
  { id: "week", label: "This week", color: C.purpleText },
  { id: "later", label: "Later", color: C.mute },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const timeOf = (d) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const pad = (n) => String(n).padStart(2, "0");

/* Each deadline is a ticket stub: a tear-off date on the left, a perforated
   edge, then what is due and how long is left. */
function Stub({ item, role, now, color, onOpen }) {
  const left = item.due.getTime() - now;
  const done = role === "student" && !!item.mine;
  const note = item.kind === "exam" ? "Exam"
    : role === "teacher" ? `${item.submitted}/${item.total} submitted`
      : done ? (item.mine.late ? "Submitted late" : "Submitted") : left < 0 && item.allowLate ? "Late submission allowed" : null;
  const clickable = item.kind === "assignment";
  const d = item.due;
  return (
    <div role={clickable ? "button" : undefined} tabIndex={clickable ? 0 : undefined} onKeyDown={(e) => clickable && e.key === "Enter" && onOpen()} onClick={clickable ? onOpen : undefined} className="dl-stub" style={{ cursor: clickable ? "pointer" : "default", display: "flex", alignItems: "stretch", background: C.card, border: `0.5px solid ${C.border}`, borderRadius: RADIUS.md, overflow: "hidden", opacity: done ? 0.55 : 1 }}>
      <div style={{ width: 62, flexShrink: 0, textAlign: "center", background: C.sidebar }}>
        <div style={{ background: done ? C.mute : color, color: "#fff", fontSize: 9.5, fontWeight: 700, letterSpacing: 0.8, padding: "3px 0" }}>{WEEKDAYS[d.getDay()].toUpperCase()}</div>
        <div style={{ fontFamily: "'Orchid', sans-serif", fontSize: 24, color: C.ink, lineHeight: 1, marginTop: 6 }}>{d.getDate()}</div>
        <div style={{ fontSize: 10, color: C.mute, margin: "2px 0 6px" }}>{MONTHS[d.getMonth()]}</div>
      </div>
      <div style={{ width: 0, borderLeft: `1.5px dashed ${C.border}`, margin: "6px 0" }} />
      <div style={{ flex: 1, minWidth: 0, padding: "11px 16px", display: "flex", alignItems: "center", gap: SP.md }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: done ? "line-through" : "none" }}>{item.title}</p>
          <p style={{ margin: "3px 0 0", fontSize: 11.5, color: C.mute }}>
            <span style={{ color: C.body, fontWeight: 600 }}>{item.course ? item.course.code : "IICT office"}</span> · {timeOf(d)}{note ? ` · ${note}` : ""}
          </p>
        </div>
        <span style={{ fontFamily: "'Orchid', sans-serif", fontSize: 15, color: left < 0 ? C.red : done ? C.mute : color, whiteSpace: "nowrap" }}>
          {left < 0 ? `${span(-left)} late` : `${span(left)}`}
        </span>
        {clickable ? <ChevronRight size={14} color={C.mute} /> : <span style={{ width: 14 }} />}
      </div>
    </div>
  );
}

/* The next deadline, ticking by the second. */
function NextUp({ item, now }) {
  const left = Math.max(0, item.due.getTime() - now);
  const sec = Math.floor(left / 1000);
  const days = Math.floor(sec / 86400);
  const clock = `${pad(Math.floor((sec % 86400) / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}`;
  const from = item.from ? item.from.getTime() : item.due.getTime() - 7 * DAY;
  const used = Math.min(100, Math.max(0, ((now - from) / (item.due.getTime() - from)) * 100));
  return (
    <div style={{ position: "relative", background: C.ink, color: "#fff", borderRadius: RADIUS.lg, padding: "20px 24px 24px", marginBottom: SP.lg, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 10.5, letterSpacing: 1.2, fontWeight: 700, color: "rgba(255,255,255,0.6)" }}>
        <span className="dl-pulse" style={{ width: 7, height: 7, borderRadius: "50%", background: "#F2A65A" }} /> NEXT UP
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: SP.lg, flexWrap: "wrap", marginTop: 10 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <p style={{ margin: 0, fontFamily: "'Orchid', sans-serif", fontSize: 20, lineHeight: 1.25 }}>{item.title}</p>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "rgba(255,255,255,0.65)" }}>{item.course ? `${item.course.code} · ${item.course.title}` : "IICT office"} · {fmtWhen(item.due)}</p>
        </div>
        <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
          {days > 0 && <span style={{ fontFamily: "'Orchid', sans-serif", fontSize: 30, marginRight: 8 }}>{days}<span style={{ fontSize: 14, opacity: 0.6, marginLeft: 3 }}>d</span></span>}
          <span style={{ fontFamily: "'Orchid', sans-serif", fontSize: 30, letterSpacing: 0.5 }}>{clock}</span>
        </div>
      </div>
      <div title={`${Math.round(used)}% of the time has passed`} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, background: "rgba(255,255,255,0.12)" }}>
        <div style={{ width: `${used}%`, height: "100%", background: "#F2A65A" }} />
      </div>
    </div>
  );
}

const STYLE = `
.dl-stub { transition: transform .12s ease, box-shadow .12s ease; }
.dl-stub:hover { transform: translateX(2px); box-shadow: 0 2px 10px rgba(36,34,49,0.06); }
@keyframes dl-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .25; } }
.dl-pulse { animation: dl-pulse 1.6s ease-in-out infinite; }
`;

export function LiveDeadlinesView({ role, teacherId, courses, assignments, submissions, announcements, setView, me }) {
  const now = useNow(1000);
  const [kind, setKind] = useState("all");
  const [courseId, setCourseId] = useState("all");
  const [showDone, setShowDone] = useState(false);
  const scope = scopeCourses(courses, role, teacherId);
  const all = deadlineItems({ role, courses: scope, assignments, submissions, announcements, myReg: me.reg })
    // Past deadlines only matter while something is still missing (students) or within the last week (teachers).
    .filter((it) => it.due.getTime() >= now || (role === "student" ? it.kind === "assignment" && !it.mine : now - it.due.getTime() < 7 * DAY));
  const filtered = all.filter((it) => (kind === "all" || it.kind === kind) && (courseId === "all" || it.course?.id === Number(courseId)));
  const done = filtered.filter((it) => role === "student" && it.mine);
  const items = showDone ? filtered : filtered.filter((it) => !(role === "student" && it.mine));
  const next = filtered.find((it) => it.due.getTime() >= now && !(role === "student" && it.mine));
  const grouped = BUCKETS.map((b) => ({ b, list: items.filter((it) => bucketOf(it, now) === b.id) })).filter((g) => g.list.length);

  return (
    <div style={{ maxWidth: 860 }}>
      <TopBar title="Live deadlines" subtitle={null} />

      <style>{STYLE}</style>
      {next ? <NextUp item={next} now={now} /> : (
        <Card style={{ display: "flex", alignItems: "center", gap: SP.md, marginBottom: SP.lg }}>
          <CheckCircle2 size={20} color={C.green} />
          <p style={{ margin: 0, fontSize: 15, fontFamily: "'Orchid', sans-serif", color: C.ink }}>All caught up. Nothing is due right now.</p>
        </Card>
      )}

      <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: SP.lg, flexWrap: "wrap" }}>
        <GhostButton active={kind === "all"} onClick={() => setKind("all")}>All</GhostButton>
        <GhostButton active={kind === "assignment"} onClick={() => setKind("assignment")}>Assignments</GhostButton>
        <GhostButton active={kind === "exam"} onClick={() => setKind("exam")}>Exams</GhostButton>
        <div style={{ flex: 1 }} />
        {scope.length > 1 && (
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} style={{ ...inputStyle, height: 32, width: "auto", padding: "0 10px" }} aria-label="Course">
            <option value="all">All courses</option>
            {scope.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
          </select>
        )}
      </div>

      {grouped.length === 0 && <p style={{ fontSize: 12.5, color: C.mute }}>Nothing on the horizon.</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: SP.xl }}>
        {grouped.map(({ b, list }) => (
          <section key={b.id}>
            <div style={{ display: "flex", alignItems: "baseline", gap: SP.sm, marginBottom: SP.sm }}>
              <span style={{ fontFamily: "'Orchid', sans-serif", fontSize: 17, color: b.color }}>{b.label}</span>
              <span style={{ fontSize: 11, color: C.mute }}>{list.length}</span>
              <span style={{ flex: 1, borderBottom: `0.5px solid ${C.border}`, transform: "translateY(-4px)" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: SP.sm }}>
              {list.map((it) => <Stub key={it.key} item={it} role={role} now={now} color={b.color} onOpen={() => setView("assignments")} />)}
            </div>
          </section>
        ))}
      </div>
      {done.length > 0 && (
        <button onClick={() => setShowDone((v) => !v)} style={{ all: "unset", cursor: "pointer", marginTop: SP.lg, fontSize: 12, color: C.purpleText, display: "inline-block" }}>
          {showDone ? "Hide submitted" : `Show ${done.length} submitted`}
        </button>
      )}
    </div>
  );
}
