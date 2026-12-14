import React from "react";
import { ChevronRight, UserCog, Users, FileCheck2, CalendarClock, AlertCircle, CheckCircle2, GraduationCap, Bell } from "lucide-react";
import { TopBar } from "../../components/layout";
import { Card, GhostButton, Pill, SectionTitle, StatCard } from "../../components/ui";
import { INSTITUTE } from "../../lib/constants";
import { C, CAT_COLOR, RADIUS, SP, tdStyle, thStyle } from "../../theme/tokens";

/* The office's overview answers three questions: what's running this
   semester, how far results have come, and what needs the office now. */
export function AdminHomeView({ semester, semesters, batches, teachers, grades, allCourses, courses, routine, announcements, setView }) {
  const current = semesters.find((s) => s.status === "active");
  const running = batches.filter((b) => b.status === "active");
  const graduating = running.filter((b) => b.level >= 8);
  const withStudents = courses.filter((c) => c.students.some((s) => s.status === "active") && c.kind !== "internship");
  const st = (id) => grades[id]?.status || "draft";
  const counts = {
    approved: withStudents.filter((c) => st(c.id) === "approved").length,
    submitted: withStudents.filter((c) => st(c.id) === "submitted").length,
    returned: withStudents.filter((c) => st(c.id) === "returned").length,
  };
  counts.notSent = withStudents.length - counts.approved - counts.submitted - counts.returned;
  const awaitingAll = allCourses.filter((c) => grades[c.id]?.status === "submitted").length;
  const earlierPending = semesters.filter((s) => s.status === "grading");
  const sem = routine.semester;
  const routineLabel = !sem ? "—" : sem.routineStatus !== "published" ? "Draft" : sem.changedSincePublish ? "Changed" : "Published";
  const suspended = teachers.filter((t) => t.status !== "active").length;

  const todo = [
    sem && sem.routineStatus !== "published" && { tone: "amber", text: `The ${sem.name} routine is still a draft. Teachers and students can't see it yet.`, action: "Open routine", view: "routine" },
    sem?.changedSincePublish && { tone: "amber", text: "The routine changed after it was published. Publish again to send the update.", action: "Open routine", view: "routine" },
    awaitingAll > 0 && { tone: "pink", text: `${awaitingAll} final ${awaitingAll === 1 ? "report is" : "reports are"} waiting for your approval.`, action: "Review results", view: "results" },
    ...earlierPending.map((s) => ({ tone: "amber", text: `${s.name} is closed but still has ${s.pending} ${s.pending === 1 ? "result" : "results"} to approve.`, action: "Results", view: "results" })),
    graduating.length > 0 && { tone: "green", text: `${graduating.map((b) => b.name).join(", ")} ${graduating.length === 1 ? "is" : "are"} in the 8th semester (internship) and graduate${graduating.length === 1 ? "s" : ""} when the next semester starts.`, action: "Semesters", view: "semesters" },
  ].filter(Boolean);
  const toneOf = { amber: [C.amberTint, C.amber], pink: [C.pinkTint, C.pink], green: [C.greenTint, C.green] };
  const bar = (n, color) => n > 0 && <div style={{ flex: n, background: color }} />;
  const notices = announcements.slice(0, 4);

  return (
    <div>
      <TopBar title={`${INSTITUTE.short} administration`} subtitle={current ? `${current.name} · ${current.start} – ${current.end}` : "No semester running"} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: SP.lg, marginBottom: SP.xl }}>
        <StatCard icon={UserCog} value={teachers.length} label={`total teachers${suspended ? ` · ${suspended} suspended` : ""}`} />
        <StatCard icon={Users} value={running.length} label={`running batches · ${current?.batches.reduce((s, b) => s + b.courses.length, 0) || 0} courses`} />
        <StatCard icon={FileCheck2} value={awaitingAll} label="reports awaiting approval" tone={awaitingAll ? "pink" : "purple"} />
        <StatCard icon={CalendarClock} value={routineLabel} label={`routine${sem ? ` for ${sem.name}` : ""}`} tone={routineLabel === "Published" ? "purple" : "pink"} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 3fr) minmax(300px, 2fr)", gap: SP.lg, marginBottom: SP.lg }}>
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "18px 20px 6px" }}><SectionTitle right={<GhostButton onClick={() => setView("batches")}>Batches <ChevronRight size={12} /></GhostButton>}>Batches this semester</SectionTitle></div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead><tr><th style={thStyle}>Batch</th><th style={thStyle}>Semester</th><th style={thStyle}>Students</th><th style={thStyle}>Courses</th><th style={thStyle}>Results approved</th></tr></thead>
            <tbody>
              {(current?.batches || []).map((b) => (
                <tr key={b.batchId}>
                  <td style={tdStyle}><b>{b.name}</b> <span style={{ color: C.mute, fontSize: 11.5 }}>{b.session}</span></td>
                  <td style={tdStyle}>{b.level >= 8 ? <Pill bg={C.greenTint} text={C.green}>8th · internship</Pill> : <Pill bg={C.purpleTint} text={C.purpleText}>{b.levelLabel}</Pill>}</td>
                  <td style={tdStyle}>{b.students}</td>
                  <td style={tdStyle}>{b.courses.length} <span style={{ color: C.mute, fontSize: 11.5 }}>({b.credits} cr)</span></td>
                  <td style={tdStyle}>{b.resultsTotal ? `${b.resultsApproved} of ${b.resultsTotal}` : "—"}</td>
                </tr>
              ))}
              {!current?.batches.length && <tr><td colSpan={5} style={{ ...tdStyle, color: C.mute }}>No batches running.</td></tr>}
            </tbody>
          </table>
        </Card>

        <Card>
          <SectionTitle>Needs your attention</SectionTitle>
          {todo.length === 0 && <p style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12.5, color: C.green, margin: 0 }}><CheckCircle2 size={14} /> Nothing waiting on the office.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: SP.sm }}>
            {todo.map((t, i) => {
              const [bg, fg] = toneOf[t.tone];
              return (
                <div key={i} style={{ display: "flex", gap: SP.sm, alignItems: "flex-start", padding: "10px 12px", borderRadius: RADIUS.md, background: bg }}>
                  {t.tone === "green" ? <GraduationCap size={14} color={fg} style={{ marginTop: 1, flexShrink: 0 }} /> : <AlertCircle size={14} color={fg} style={{ marginTop: 1, flexShrink: 0 }} />}
                  <span style={{ fontSize: 12, color: fg, flex: 1, lineHeight: 1.45 }}>{t.text}</span>
                  <button onClick={() => setView(t.view)} style={{ border: "none", background: "transparent", color: fg, fontWeight: 600, fontSize: 11.5, cursor: "pointer", whiteSpace: "nowrap" }}>{t.action} →</button>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: SP.lg }}>
        <Card>
          <SectionTitle right={<GhostButton onClick={() => setView("results")}>Final results <ChevronRight size={12} /></GhostButton>}>Results this semester</SectionTitle>
          {withStudents.length === 0 ? <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>No course has students yet.</p> : (
            <>
              <div style={{ display: "flex", height: 10, borderRadius: 6, overflow: "hidden", background: C.greyTint, marginBottom: SP.md }}>
                {bar(counts.approved, C.green)}{bar(counts.submitted, C.purpleText)}{bar(counts.returned, C.pink)}{bar(counts.notSent, "#D9D5DE")}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SP.sm, fontSize: 12, color: C.body }}>
                {[["Approved", counts.approved, C.green], ["Awaiting approval", counts.submitted, C.purpleText], ["Returned to teacher", counts.returned, C.pink], ["Not sent yet", counts.notSent, "#B9B4C0"]].map(([k, v, col]) => (
                  <span key={k} style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: col }} />{k}: <b style={{ color: C.ink }}>{v}</b></span>
                ))}
              </div>
            </>
          )}
        </Card>
        <Card>
          <SectionTitle right={<GhostButton onClick={() => setView("announcements")}>All notices <ChevronRight size={12} /></GhostButton>}>Latest office notices</SectionTitle>
          {notices.length === 0 && <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>No notices yet.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: SP.sm }}>
            {notices.map((n) => {
              const cat = CAT_COLOR[n.category] || CAT_COLOR.notice;
              return (
                <div key={n.id} style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
                  <Bell size={12} color={cat.text} />
                  <span style={{ fontSize: 12.5, color: C.ink, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.title}</span>
                  <Pill bg={cat.tint} text={cat.text}>{cat.label}</Pill>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
