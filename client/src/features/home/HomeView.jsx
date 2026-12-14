import React from "react";
import { BookOpen, CalendarDays, AlarmClock, ChevronRight, ShieldAlert, UserPlus, FileCheck2, Bell, ClipboardCheck, Award } from "lucide-react";
import { NAV_ITEMS, TopBar } from "../../components/layout";
import { Card, GhostButton, Pill, SectionTitle } from "../../components/ui";
import { attendancePct, notEligible } from "../../lib/attendance";
import { STATUS_PILL, isLocked } from "../../lib/constants";
import { reportRows } from "../../lib/reports";
import { TODAY_NAME } from "../../lib/constants";
import { deadlineItems, fmtWhen, scopeCourses, to12h, useNow } from "../../lib/helpers";
import { C, CAT_COLOR, RADIUS, SP, labelCaps, serif } from "../../theme/tokens";

export const NAV_BLURB = {
  courses: "Materials & schedule",
  routine: "Weekly class schedule",
  announcements: "Notices & exams",
  grades: "Marks & results",
  attendance: "Track presence",
  deadlines: "What's due soon",
  batches: "Batches & student lists",
  teachers: "Open & manage accounts",
  manageCourses: "Course list by semester",
  results: "Approve grade reports",
  assignments: "Submit & mark work",
  semesters: "Run & archive terms",
};

export const quickNavFor = (role) => NAV_ITEMS[role].filter((n) => n.id !== "home").map((n) => ({ ...n, blurb: NAV_BLURB[n.id] }));

export function QuickNav({ role, setView }) {
  return (
    <>
      <SectionTitle>Quick navigation</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: SP.lg }}>
        {quickNavFor(role).map((n) => {
          const Icon = n.icon;
          return (
            <button key={n.id} onClick={() => setView(n.id)} style={{ textAlign: "left", border: `0.5px solid ${C.border}`, borderRadius: RADIUS.lg, background: C.card, padding: SP.lg, cursor: "pointer", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: SP.xl, minHeight: 110 }}>
              <div style={{ width: 30, height: 30, borderRadius: RADIUS.sm + 1, border: `0.5px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon size={15} color={C.body} />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: C.ink }}>{n.label}</span>
                  <ChevronRight size={13} color={C.purpleText} />
                </div>
                <p style={{ margin: "3px 0 0", fontSize: 11, color: C.mute }}>{n.blurb}</p>
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
const firstName = (name) => name.replace(/^(Dr\.|Prof\.)\s*/i, "").split(" ")[0];
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

function Panel({ icon: Icon, value, label, children, action }) {
  return (
    <Card style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: SP.md }}>
        <div style={{ width: 40, height: 40, borderRadius: "50%", background: C.purpleTint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Icon size={18} color={C.purpleText} />
        </div>
        <div>
          <p style={{ margin: 0, fontSize: 24, fontWeight: 700, color: C.purple, lineHeight: 1.1, fontFamily: serif }}>{value}</p>
          <p style={{ margin: "2px 0 0", fontSize: 11.5, color: C.mute }}>{label}</p>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.sm, borderTop: `0.5px solid ${C.border}`, paddingTop: SP.md, flex: 1 }}>{children}</div>
      {action}
    </Card>
  );
}
const Empty = ({ children }) => <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>{children}</p>;

/* Today's classes from the published routine, with the next one marked. */
function TodayPanel({ routine, role }) {
  const now = useNow(60000);
  const d = new Date(now);
  const nowMin = d.getHours() * 60 + d.getMinutes();
  const today = routine.sessions.filter((s) => s.day === TODAY_NAME && !s.hidden).sort((a, b) => a.start.localeCompare(b.start));
  const live = today.filter((s) => !s.cancelled);
  const nextId = live.find((s) => toMin(s.end) > nowMin)?.id;
  return (
    <Panel icon={CalendarDays} value={live.length} label={`${live.length === 1 ? "class" : "classes"} today`}>
      {!routine.published && <Empty>The routine for this semester isn't published yet.</Empty>}
      {routine.published && today.length === 0 && <Empty>No classes today.</Empty>}
      {today.map((s) => {
        const isNext = s.id === nextId;
        const past = toMin(s.end) <= nowMin;
        return (
          <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: isNext ? "6px 8px" : "0 0", margin: isNext ? "0 -8px" : 0, borderRadius: RADIUS.sm, background: isNext ? C.purpleTint : "transparent", opacity: past && !isNext ? 0.55 : 1 }}>
            <span style={{ fontSize: 11.5, color: isNext ? C.purpleText : C.mute, width: 64, flexShrink: 0, fontWeight: isNext ? 600 : 400 }}>{to12h(s.start)}</span>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: s.cancelled ? C.mute : C.ink, textDecoration: s.cancelled ? "line-through" : "none" }}>{s.code}</span>
            <span style={{ fontSize: 11.5, color: C.mute, flex: 1 }}>{s.room}{role === "teacher" ? ` · ${s.batch}` : ""}</span>
            {isNext && <Pill bg={C.card} text={C.purpleText}>{toMin(s.start) <= nowMin ? "Now" : "Next"}</Pill>}
            {s.cancelled && <span style={{ fontSize: 10.5, color: C.mute, fontWeight: 600 }}>Cancelled</span>}
          </div>
        );
      })}
    </Panel>
  );
}

function DuePanel({ items, setView, role }) {
  const now = useNow(60000);
  const soon = items.filter((it) => it.due.getTime() >= now && it.due.getTime() - now < 7 * 86400000 && !(role === "student" && it.mine));
  return (
    <Panel icon={AlarmClock} value={soon.length} label={role === "student" ? "due in the next 7 days" : "deadlines in the next 7 days"}
      action={<GhostButton onClick={() => setView("deadlines")} style={{ marginTop: SP.md, alignSelf: "flex-start" }}>Live deadlines <ChevronRight size={12} /></GhostButton>}>
      {soon.length === 0 && <Empty>Nothing due this week.</Empty>}
      {soon.slice(0, 4).map((it) => {
        const h = (it.due.getTime() - now) / 3600000;
        return (
          <div key={it.key} style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: h < 24 ? C.pink : h < 72 ? C.amber : C.purpleText, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: C.ink, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.title}</span>
            <span style={{ fontSize: 11, color: C.mute, whiteSpace: "nowrap" }}>{it.course?.code} · {h < 24 ? `${Math.max(1, Math.round(h))}h` : fmtWhen(it.due)}</span>
          </div>
        );
      })}
    </Panel>
  );
}

/* Student: attendance per course this semester, against the 50% line. */
function AttendancePanel({ courses, attendanceData, myReg, setView }) {
  const rows = courses.map((c) => ({ c, pct: attendancePct(c.id, myReg, attendanceData) })).filter((r) => r.pct != null);
  const avg = rows.length ? Math.round(rows.reduce((s, r) => s + r.pct, 0) / rows.length) : null;
  return (
    <Panel icon={ClipboardCheck} value={avg == null ? "—" : `${avg}%`} label="average attendance"
      action={<GhostButton onClick={() => setView("attendance")} style={{ marginTop: SP.md, alignSelf: "flex-start" }}>Attendance <ChevronRight size={12} /></GhostButton>}>
      {rows.length === 0 && <Empty>No attendance taken yet.</Empty>}
      {rows.map(({ c, pct }) => {
        const low = notEligible(pct);
        return (
          <div key={c.id}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 3 }}>
              <span style={{ color: C.ink, fontWeight: 600 }}>{c.code}</span>
              <span style={{ color: low ? C.red : C.body, fontWeight: low ? 600 : 400 }}>{pct}%</span>
            </div>
            <div style={{ position: "relative", height: 5, borderRadius: 4, background: C.greyTint }}>
              <div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: low ? C.red : pct < 75 ? C.amber : C.green }} />
              <div title="50%: exam eligibility" style={{ position: "absolute", left: "50%", top: -2, width: 1, height: 9, background: C.mute }} />
            </div>
          </div>
        );
      })}
    </Panel>
  );
}

/* Student: marks the teacher has published this semester. */
function ResultsPanel({ courses, grades, attendanceData, setView }) {
  const shown = courses.map((c) => ({ c, g: grades[c.id] })).filter(({ g }) => g && g.status !== "draft" && Object.keys(g.marks).length);
  return (
    <Panel icon={Award} value={shown.length} label="courses with marks out"
      action={<GhostButton onClick={() => setView("grades")} style={{ marginTop: SP.md, alignSelf: "flex-start" }}>Grades <ChevronRight size={12} /></GhostButton>}>
      {shown.length === 0 && <Empty>No marks published yet.</Empty>}
      {shown.map(({ c, g }) => {
        const row = reportRows(c, g, attendanceData)[0];
        const pill = STATUS_PILL[g.status];
        return (
          <div key={c.id} style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: C.ink, width: 62 }}>{c.code}</span>
            <span style={{ fontSize: 12, color: C.body, flex: 1 }}>{row ? `${row.total} / 40` : "—"}</span>
            <Pill bg={pill.bg} text={pill.text}>{g.status === "published" ? "Check marks" : pill.label}</Pill>
          </div>
        );
      })}
    </Panel>
  );
}

function NoticesStrip({ announcements, courses, setView }) {
  const list = announcements.slice(0, 4);
  if (!list.length) return null;
  return (
    <Card>
      <SectionTitle right={<GhostButton onClick={() => setView("announcements")}>All announcements <ChevronRight size={12} /></GhostButton>}>Latest announcements</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: SP.md }}>
        {list.map((n) => {
          const cat = CAT_COLOR[n.category] || CAT_COLOR.notice;
          const c = courses.find((x) => x.id === n.courseId);
          return (
            <div key={n.id} style={{ padding: "10px 12px", borderRadius: RADIUS.md, background: C.sidebar }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }}>
                <Bell size={11} color={cat.text} />
                <span style={{ fontSize: 10.5, fontWeight: 600, color: cat.text }}>{cat.label}</span>
                <span style={{ fontSize: 10.5, color: C.mute }}>· {c ? c.code : "IICT office"}</span>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: C.ink, fontWeight: 600 }}>{n.title}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function HomeView({ role, teacherId, courses, announcements, assignments, submissions, setView, attendanceData, grades, routine, joinRequests, semester, me: account }) {
  const scope = scopeCourses(courses, role, teacherId);
  const items = deadlineItems({ role, courses: scope, assignments, submissions, announcements, myReg: account.reg });
  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: SP.lg, marginBottom: SP.xl };

  if (role === "student") {
    const low = scope.filter((c) => notEligible(attendancePct(c.id, account.reg, attendanceData)));
    const pendingReq = joinRequests.filter((r) => r.status === "pending").length;
    return (
      <div>
        <TopBar title={`${greeting()}, ${firstName(account.name)}`} subtitle={[account.batch, account.levelLabel, semester?.name].filter(Boolean).join(" · ") || null} />
        {low.length > 0 && (
          <div onClick={() => setView("attendance")} style={{ cursor: "pointer", padding: "12px 16px", borderRadius: RADIUS.md, background: C.redTint, color: C.red, fontSize: 12.5, marginBottom: SP.xl, display: "flex", gap: SP.sm, alignItems: "center" }}>
            <ShieldAlert size={15} /> Your attendance is below 50% in {low.map((c) => `${c.code} (${attendancePct(c.id, account.reg, attendanceData)}%)`).join(", ")}. You won't be eligible for the exam unless it goes up.
          </div>
        )}
        {scope.length === 0 && (
          <Card style={{ marginBottom: SP.xl, display: "flex", alignItems: "center", gap: SP.md }}>
            <BookOpen size={18} color={C.purpleText} />
            <span style={{ fontSize: 12.5, color: C.body, flex: 1 }}>{pendingReq ? `${pendingReq} join ${pendingReq === 1 ? "request is" : "requests are"} waiting for the teacher.` : "You haven't joined any course this semester yet."}</span>
            <GhostButton onClick={() => setView("courses")}>Find a course <ChevronRight size={12} /></GhostButton>
          </Card>
        )}
        <div style={grid}>
          <TodayPanel routine={routine} role={role} />
          <DuePanel items={items} setView={setView} role={role} />
          <AttendancePanel courses={scope} attendanceData={attendanceData} myReg={account.reg} setView={setView} />
          <ResultsPanel courses={scope} grades={grades} attendanceData={attendanceData} setView={setView} />
        </div>
        <NoticesStrip announcements={announcements} courses={courses} setView={setView} />
      </div>
    );
  }

  // Teacher
  const requests = joinRequests.filter((r) => r.status === "pending" && scope.some((c) => c.id === r.courseId));
  const toSend = scope.filter((c) => c.studentCount > 0 && !isLocked(grades[c.id]));
  return (
    <div>
      <TopBar title={`${greeting()}, ${firstName(account.name)}`} subtitle={semester?.name || null} />
      <div style={grid}>
        <TodayPanel routine={routine} role={role} />
        <DuePanel items={items} setView={setView} role={role} />
        <Panel icon={UserPlus} value={requests.length} label="join requests waiting"
          action={<GhostButton onClick={() => setView("courses")} style={{ marginTop: SP.md, alignSelf: "flex-start" }}>My courses <ChevronRight size={12} /></GhostButton>}>
          {requests.length === 0 && <Empty>No students waiting.</Empty>}
          {requests.slice(0, 4).map((r) => (
            <div key={r.id} style={{ display: "flex", gap: SP.sm, fontSize: 12 }}>
              <span style={{ color: C.ink, flex: 1 }}>{r.name}</span><span style={{ color: C.mute }}>{r.courseCode}</span>
            </div>
          ))}
        </Panel>
        <Panel icon={FileCheck2} value={toSend.length} label="reports not sent to the office yet"
          action={<GhostButton onClick={() => setView("grades")} style={{ marginTop: SP.md, alignSelf: "flex-start" }}>Grades <ChevronRight size={12} /></GhostButton>}>
          {toSend.length === 0 && <Empty>Every report is with the office.</Empty>}
          {toSend.slice(0, 4).map((c) => {
            const pill = STATUS_PILL[grades[c.id]?.status || "draft"];
            return (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
                <span style={{ fontSize: 12, color: C.ink, flex: 1 }}>{c.code} <span style={{ color: C.mute }}>· {c.batch}</span></span>
                <Pill bg={pill.bg} text={pill.text}>{pill.label}</Pill>
              </div>
            );
          })}
        </Panel>
      </div>
      <NoticesStrip announcements={announcements} courses={courses} setView={setView} />
    </div>
  );
}
