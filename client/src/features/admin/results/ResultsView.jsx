import React, { useState } from "react";
import { RotateCcw, Check, Download, FileCheck2 } from "lucide-react";
import { api } from "../../../api";
import { TopBar } from "../../../components/layout";
import { Card, GhostButton, Modal, Pill, PrimaryButton, TextPromptModal } from "../../../components/ui";
import { useData } from "../../../data/DataContext";
import { notEligible } from "../../../lib/attendance";
import { ADMIN_PILL, adminStatus, pendingIn } from "../../../lib/constants";
import { studentLabel, fmtDateTime } from "../../../lib/helpers";
import { exportReportCSV, reportRows } from "../../../lib/reports";
import { C, RADIUS, SP, labelCaps, tdStyle, thStyle } from "../../../theme/tokens";

export function AdminPill({ g }) {
  const p = ADMIN_PILL[adminStatus(g)];
  return <Pill bg={p.bg} text={p.text}>{p.label}</Pill>;
}

export function ReportModal({ course, g, teacher, attendanceData, semesterName, onClose, onApprove, onReturn }) {
  const rows = reportRows(course, g, attendanceData);
  const [returning, setReturning] = useState(false);
  const officeHistory = g.history.filter((h) => /IICT office|Returned/.test(h.text));
  return (
    <Modal title={`Final report — ${course.code} ${course.title}`} onClose={onClose} width={680}>
      <div style={{ display: "flex", gap: SP.lg, flexWrap: "wrap", marginBottom: SP.md, fontSize: 12, color: C.body, alignItems: "center" }}>
        <span><b>Teacher:</b> {teacher ? teacher.name : "Unassigned"}</span>
        <span><b>Batch:</b> {course.batch}</span>
        <span><b>Semester:</b> {semesterName}</span>
        <AdminPill g={g} />
      </div>
      <div style={{ overflowX: "auto", border: `0.5px solid ${C.border}`, borderRadius: RADIUS.md, marginBottom: SP.md }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr>{["Student", "Midterm (20)", "Evaluation (10)", "Attendance", "Att. mark (10)", "Total (40)"].map((h) => <th key={h} style={{ ...thStyle, padding: "10px 12px" }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.reg}>
                <td style={{ ...tdStyle, padding: "10px 12px" }}>{studentLabel(r)}</td>
                <td style={{ ...tdStyle, padding: "10px 12px" }}>{r.midterm}</td>
                <td style={{ ...tdStyle, padding: "10px 12px" }}>{r.evaluation}</td>
                <td style={{ ...tdStyle, padding: "10px 12px", color: notEligible(r.pct) ? C.red : C.ink, whiteSpace: "nowrap" }}>{r.pct != null ? `${r.pct}%` : "—"}{notEligible(r.pct) ? " · not eligible" : ""}</td>
                <td style={{ ...tdStyle, padding: "10px 12px" }}>{r.attMark}</td>
                <td style={{ ...tdStyle, padding: "10px 12px", fontWeight: 600 }}>{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {officeHistory.length > 0 && (
        <div style={{ marginBottom: SP.md }}>
          <p style={{ ...labelCaps, margin: `0 0 6px` }}>History</p>
          {officeHistory.map((h, i) => <p key={i} style={{ margin: "0 0 3px", fontSize: 11.5, color: C.body }}><span style={{ color: C.mute }}>{fmtDateTime(h.at)} ·</span> {h.text}</p>)}
        </div>
      )}
      <div style={{ display: "flex", gap: SP.sm, flexWrap: "wrap" }}>
        {g.status === "submitted" && onApprove && <PrimaryButton onClick={() => { onApprove(); onClose(); }} style={{ background: C.green }}><Check size={13} /> Approve report</PrimaryButton>}
        {g.status === "submitted" && onReturn && <GhostButton onClick={() => setReturning(true)} style={{ height: 36, color: C.pink }}><RotateCcw size={12} /> Return to teacher</GhostButton>}
        <GhostButton onClick={() => exportReportCSV(course, rows, { withMidterms: false })} style={{ height: 36, marginLeft: "auto" }}><Download size={12} /> Download CSV</GhostButton>
      </div>
      {returning && <TextPromptModal title="Return report to teacher" label="What needs fixing?" placeholder="e.g. Attendance for 2022831003 looks incomplete." confirmLabel="Return report" danger onClose={() => setReturning(false)} onConfirm={(note) => { onReturn(note); onClose(); }} />}
    </Modal>
  );
}

export function ResultsView({ allCourses, semesters, teachers, grades, attendanceData }) {
  const { actOne } = useData();
  // Results can be approved for the active semester and for any earlier
  // semester that is still waiting on reports ("grading").
  // Also an archived semester when a teacher reopened and re-sent one of its reports.
  const open = semesters.filter((s) => s.status === "active" || s.status === "grading" || allCourses.some((c) => c.semesterId === s.id && grades[c.id]?.status === "submitted"));
  const oldestGrading = open.find((s) => s.status === "grading");
  const [semId, setSemId] = useState((oldestGrading || open.find((s) => s.status === "active"))?.id);
  const [openId, setOpenId] = useState(null);
  const [filter, setFilter] = useState("all");
  const sem = semesters.find((s) => s.id === semId);
  const courses = allCourses.filter((c) => c.semesterId === semId);

  // Approving the last pending report of a grading semester archives it (server side).
  const approve = (id) => actOne(() => api.grades.approve(id), "grades", id, ["semesters"]);
  const giveBack = (id, note) => actOne(() => api.grades.giveBack(id, note), "grades", id);

  const countOf = (k) => courses.filter((c) => adminStatus(grades[c.id]) === k || (k === "notsent" && adminStatus(grades[c.id]) === "returned")).length;
  const rows = courses.filter((c) => {
    const st = adminStatus(grades[c.id]);
    return filter === "all" || st === filter || (filter === "notsent" && st === "returned");
  });
  const openCourse = courses.find((c) => c.id === openId);

  return (
    <div>
      <TopBar title="Final results" subtitle={null} />
      {open.length > 1 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: SP.md }}>
          <span style={{ ...labelCaps, marginRight: 2 }}>Semester</span>
          {open.map((s) => {
            const pending = pendingIn(s.id, allCourses, grades).length;
            return <GhostButton key={s.id} active={semId === s.id} onClick={() => { setSemId(s.id); setFilter("all"); }}>{s.name}{s.status === "grading" ? ` · ${pending} pending` : " (current)"}</GhostButton>;
          })}
        </div>
      )}
      {sem?.status === "grading" && (
        <div style={{ padding: "10px 14px", borderRadius: RADIUS.sm + 2, background: C.amberTint, color: C.amber, fontSize: 12, marginBottom: SP.md }}>
          {sem.name} has ended, but some results haven't been approved yet. It moves to the archive automatically once every report is approved.
        </div>
      )}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: SP.xl }}>
        <GhostButton active={filter === "all"} onClick={() => setFilter("all")}>All ({courses.length})</GhostButton>
        <GhostButton active={filter === "submitted"} onClick={() => setFilter("submitted")}>Awaiting approval ({countOf("submitted")})</GhostButton>
        <GhostButton active={filter === "approved"} onClick={() => setFilter("approved")}>Approved ({countOf("approved")})</GhostButton>
        <GhostButton active={filter === "notsent"} onClick={() => setFilter("notsent")}>Not sent yet ({countOf("notsent")})</GhostButton>
      </div>
      <Card style={{ padding: "6px 10px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr>
              <th style={thStyle}>Course</th>
              <th style={thStyle}>Batch</th>
              <th style={thStyle}>Teacher</th>
              <th style={thStyle}>Status</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Report</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const g = grades[c.id];
              const t = teachers.find((x) => x.id === c.teacherId);
              const canOpen = g && (g.status === "submitted" || g.status === "approved");
              return (
                <tr key={c.id}>
                  <td style={tdStyle}><b>{c.code}</b> <span style={{ color: C.mute }}>{c.title}</span></td>
                  <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>{c.batch}</td>
                  <td style={tdStyle}>{t ? t.name : <span style={{ color: C.pink }}>Unassigned</span>}</td>
                  <td style={tdStyle}><AdminPill g={g} /></td>
                  <td style={{ ...tdStyle, textAlign: "right" }}>
                    {canOpen ? <GhostButton onClick={() => setOpenId(c.id)} style={{ height: 28, fontSize: 11.5, marginLeft: "auto" }}><FileCheck2 size={12} /> {g.status === "submitted" ? "Review" : "View"}</GhostButton> : <span style={{ fontSize: 11.5, color: C.mute }}>—</span>}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={5} style={{ ...tdStyle, color: C.mute, textAlign: "center" }}>Nothing here.</td></tr>}
          </tbody>
        </table>
      </Card>
      {openCourse && <ReportModal course={openCourse} g={grades[openCourse.id]} semesterName={sem?.name} teacher={teachers.find((t) => t.id === openCourse.teacherId)} attendanceData={attendanceData} onClose={() => setOpenId(null)} onApprove={() => approve(openCourse.id)} onReturn={(note) => giveBack(openCourse.id, note)} />}
    </div>
  );
}
