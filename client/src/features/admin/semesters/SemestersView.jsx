import React, { useState } from "react";
import { ChevronRight, Archive, CalendarRange, FileCheck2, GraduationCap } from "lucide-react";
import { api } from "../../../api";
import { TopBar } from "../../../components/layout";
import { BackLink, Card, ConfirmModal, GhostButton, Modal, Pill, PrimaryButton, SectionTitle } from "../../../components/ui";
import { useData } from "../../../data/DataContext";
import { C, RADIUS, SP, labelCaps } from "../../../theme/tokens";
import { AdminPill, ReportModal } from "../results/ResultsView";
import { StartSemesterModal, UndoStartCard } from "./StartSemesterModal";

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/* One batch inside a semester card: where it was, how big, what it took,
   who taught it and how its results ended. */
function BatchBlock({ b, allCourses, grades, onReport }) {
  const [open, setOpen] = useState(true);
  return (
    <div style={{ border: `0.5px solid ${C.border}`, borderRadius: RADIUS.md, padding: "12px 14px", background: C.card }}>
      <div style={{ display: "flex", alignItems: "center", gap: SP.sm, flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: C.ink }}>{b.name}</span>
        <Pill bg={C.purpleTint} text={C.purpleText}>{b.levelLabel}</Pill>
        {b.graduatedAfter && <Pill bg={C.greenTint} text={C.green}><GraduationCap size={10} style={{ verticalAlign: -1 }} /> Graduated after this</Pill>}
        <button onClick={() => setOpen((v) => !v)} style={{ marginLeft: "auto", border: "none", background: "transparent", cursor: "pointer", color: C.purpleText, fontSize: 11.5, display: "flex", alignItems: "center", gap: 2 }}>
          {open ? "Hide courses" : "Courses"} <ChevronRight size={12} style={{ transform: open ? "rotate(90deg)" : "none" }} />
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: SP.sm, marginTop: SP.sm }}>
        {[
          ["Students", b.students],
          ["Courses", `${b.courses.length} · ${b.credits} cr`],
          ["Results approved", b.resultsTotal ? `${b.resultsApproved}/${b.resultsTotal}` : "—"],
          ["Attendance", b.attendancePct != null ? `${b.attendancePct}%` : "—"],
        ].map(([k, v]) => (
          <div key={k}><p style={{ ...labelCaps, margin: 0, fontSize: 9.5 }}>{k}</p><p style={{ margin: "2px 0 0", fontSize: 12.5, color: C.ink, fontWeight: 600 }}>{v}</p></div>
        ))}
      </div>
      {b.resultsTotal > 0 && (
        <div style={{ height: 4, borderRadius: 4, background: C.greyTint, marginTop: SP.sm, overflow: "hidden" }}>
          <div style={{ width: `${pct(b.resultsApproved, b.resultsTotal)}%`, height: "100%", background: C.green }} />
        </div>
      )}
      {b.teachers.length > 0 && <p style={{ margin: `${SP.sm}px 0 0`, fontSize: 11.5, color: C.mute }}>Taught by {b.teachers.join(", ")}</p>}
      {open && (
        <div style={{ marginTop: SP.sm, borderTop: `0.5px solid ${C.border}`, paddingTop: SP.sm, display: "flex", flexDirection: "column", gap: 6 }}>
          {b.courses.map((c) => {
            const course = allCourses.find((x) => x.id === c.id);
            const g = grades[c.id];
            const canOpen = course && g && (g.status === "submitted" || g.status === "approved");
            return (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: C.ink, width: 62 }}>{c.code}</span>
                <span style={{ fontSize: 12, color: C.body, flex: 1 }}>{c.title}<span style={{ color: C.mute }}> · {c.teacherName || "no teacher"} · {c.students} students</span></span>
                {c.report ? <AdminPill g={g || { status: c.report }} /> : <span style={{ fontSize: 11, color: C.mute }}>No students</span>}
                {canOpen && <GhostButton onClick={() => onReport(course)} style={{ height: 26, fontSize: 11 }}><FileCheck2 size={11} /> Report</GhostButton>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function statusPill(sem) {
  if (sem.status === "active") return <Pill bg={C.greenTint} text={C.green}>Running</Pill>;
  if (sem.status === "grading") return <Pill bg={C.amberTint} text={C.amber}>Results pending · {sem.pending}</Pill>;
  if (sem.pending > 0) return <Pill bg={C.pinkTint} text={C.pink}>{sem.pending} reopened</Pill>;
  return <Pill bg={C.greyTint} text={C.greyText}>Archived</Pill>;
}

/* A compact card: name, status and a few numbers. Everything else is on
   the semester's own page. */
function SemesterCard({ sem, onOpen }) {
  const students = sem.batches.reduce((s, b) => s + b.students, 0);
  const courses = sem.batches.reduce((s, b) => s + b.courses.length, 0);
  const Icon = sem.status === "active" ? CalendarRange : sem.status === "grading" ? FileCheck2 : Archive;
  return (
    <button onClick={onOpen} style={{ all: "unset", cursor: "pointer", display: "block" }}>
      <Card style={{ padding: "16px 18px", display: "flex", alignItems: "center", gap: SP.md }}>
        <div style={{ width: 38, height: 38, borderRadius: RADIUS.md, background: sem.status === "active" ? C.greenTint : sem.status === "grading" ? C.amberTint : C.greyTint, color: sem.status === "active" ? C.green : sem.status === "grading" ? C.amber : C.greyText, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={17} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: SP.sm, flexWrap: "wrap" }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>{sem.name}</span>
            {statusPill(sem)}
          </div>
          <p style={{ margin: "3px 0 0", fontSize: 11.5, color: C.mute }}>{sem.start} – {sem.end}</p>
          <p style={{ margin: "2px 0 0", fontSize: 11.5, color: C.mute }}>{sem.batches.length} batches · {students} students · {courses} courses</p>
        </div>
        <ChevronRight size={16} color={C.mute} />
      </Card>
    </button>
  );
}

export function SemestersView({ semesters, allCourses, grades, attendanceData, teachers, batches, setView, routeId, openItem }) {
  const { act } = useData();
  const active = semesters.find((s) => s.status === "active");
  const [starting, setStarting] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [started, setStarted] = useState(null);
  const past = semesters.filter((s) => s.status !== "active").slice().reverse();
  const open = semesters.find((s) => s.id === routeId);

  const RELOAD = ["semesters", "batches", "courses", "routine", "grades", "attendance", "catalog", "announcements"];
  const startNext = async (newName, closing) => {
    const r = await act(() => api.semesters.startNext(newName, closing), RELOAD);
    if (!r) return false;
    setStarted(r);
    return true;
  };
  const [undoing, setUndoing] = useState(null);

  return (
    <div>
      {!open ? (
        <>
          <TopBar title="Semesters" subtitle="Open a semester to see every batch in it, its courses, teachers and results." right={null} />
          {active && (
            <>
              <SectionTitle>Running</SectionTitle>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: SP.lg, marginBottom: SP.xl }}>
                <SemesterCard sem={active} onOpen={() => openItem(active.id)} />
              </div>
            </>
          )}
          <SectionTitle>Earlier semesters</SectionTitle>
          {past.length === 0 && <p style={{ fontSize: 12.5, color: C.mute }}>No earlier semesters yet.</p>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: SP.lg }}>
            {past.map((sem) => <SemesterCard key={sem.id} sem={sem} onOpen={() => openItem(sem.id)} />)}
          </div>
        </>
      ) : (
        <>
          <BackLink onClick={() => openItem(null)}>All semesters</BackLink>
          <TopBar
            title={open.name}
            subtitle={<span style={{ display: "inline-flex", alignItems: "center", gap: SP.sm }}>{statusPill(open)} {open.start} – {open.end}</span>}
            right={open.status === "active"
              ? <GhostButton onClick={() => setStarting(true)}><CalendarRange size={13} /> Start next semester…</GhostButton>
              : open.pending > 0 && <GhostButton onClick={() => setView("results")}>Results <ChevronRight size={12} /></GhostButton>}
          />
          {open.status === "active" && <UndoStartCard sem={open} onUndo={() => setUndoing(open)} />}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: SP.lg, marginBottom: SP.xl }}>
            {[
              ["Batches", open.batches.length],
              ["Students", open.batches.reduce((s, b) => s + b.students, 0)],
              ["Courses", open.batches.reduce((s, b) => s + b.courses.length, 0)],
              ["Results approved", (() => { const t = open.batches.reduce((s, b) => s + b.resultsTotal, 0); return t ? `${open.batches.reduce((s, b) => s + b.resultsApproved, 0)}/${t}` : "—"; })()],
              ...(open.status === "active" ? [["Routine", open.routineStatus === "published" ? (open.routineChanged ? "Published, changed since" : "Published") : "Draft"]] : []),
            ].map(([k, v]) => (
              <Card key={k} style={{ padding: "14px 16px" }}><p style={{ ...labelCaps, margin: 0 }}>{k}</p><p style={{ margin: "4px 0 0", fontSize: 16, color: C.ink, fontWeight: 600 }}>{v}</p></Card>
            ))}
          </div>
          <SectionTitle>Batches in {open.name}</SectionTitle>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(460px, 1fr))", gap: SP.lg, alignItems: "start" }}>
            {open.batches.map((b) => <BatchBlock key={b.batchId} b={b} allCourses={allCourses} grades={grades} onReport={(c) => setViewing({ c, sem: open })} />)}
          </div>
          {open.batches.length === 0 && <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>No batches recorded for this semester.</p>}
        </>
      )}

      {starting && <StartSemesterModal semesters={semesters} onClose={() => setStarting(false)} onStart={startNext} />}
      {undoing && <ConfirmModal title={`Undo the start of ${undoing.name}`} message={`${undoing.name} is removed with its draft courses and routine, every batch goes back to the semester it was in, and ${undoing.undo.previous} is the running semester again.`} confirmLabel={`Go back to ${undoing.undo.previous}`} onClose={() => setUndoing(null)} onConfirm={async () => { const r = await act(() => api.semesters.undoStart(undoing.id), RELOAD); if (r) openItem(null); }} />}
      {started && (
        <Modal title={`${started.name} started`} onClose={() => setStarted(null)}>
          <div style={{ fontSize: 12.5, color: C.body, lineHeight: 1.55 }}>
            {started.moved.length > 0 && <p style={{ margin: "0 0 8px" }}>{started.moved.map((m) => `${m.name} → ${m.levelLabel}`).join(", ")}.</p>}
            {started.graduated.length > 0 && <p style={{ margin: "0 0 8px" }}>{started.graduated.join(", ")} graduated.</p>}
            <p style={{ margin: "0 0 14px" }}>A draft routine with {started.sessions} classes is ready. Assign teachers and publish it from the Routine page. Until then, you can still undo this start from this page.</p>
            <div style={{ display: "flex", gap: SP.sm }}>
              <PrimaryButton onClick={() => { setStarted(null); setView("routine"); }}>Open routine</PrimaryButton>
              <GhostButton onClick={() => { const id = started.id; setStarted(null); openItem(id); }}>Go to {started.name}</GhostButton>
            </div>
          </div>
        </Modal>
      )}
      {viewing && <ReportModal course={viewing.c} g={grades[viewing.c.id]} semesterName={viewing.sem.name} teacher={teachers.find((t) => t.id === viewing.c.teacherId)} attendanceData={attendanceData} onClose={() => setViewing(null)} />}
    </div>
  );
}
