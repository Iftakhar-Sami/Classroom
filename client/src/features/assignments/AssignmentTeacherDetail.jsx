import React, { useState } from "react";
import { Check, Download, Paperclip, Send } from "lucide-react";
import { downloadFile } from "../../api/client";
import { api } from "../../api";
import { TopBar } from "../../components/layout";
import { BackLink, Card, GhostButton, Pill, PrimaryButton, SectionTitle } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { SUB_PILL } from "../../lib/constants";
import { downloadCSV, fmtWhen, studentLabel, submissionState } from "../../lib/helpers";
import { C, SP, inputStyle, numInput, tdStyle, thStyle } from "../../theme/tokens";

export function AssignmentTeacherDetail({ a, course, subs: saved, activeStudents, goBack }) {
  const { act } = useData();
  // Edits show at once; each field saves when you leave it.
  const [edits, setEdits] = useState({});
  const subs = Object.fromEntries(Object.entries(saved).map(([reg, s]) => [reg, { ...s, ...edits[reg] }]));
  const setSub = (reg, patch) => setEdits((e) => ({ ...e, [reg]: { ...e[reg], ...patch } }));
  const saveSub = async (reg, field) => {
    const value = edits[reg]?.[field];
    if (value === undefined || value === saved[reg]?.[field]) return;
    await act(() => api.assignments.mark(a.id, reg, { [field]: value }), ["assignments"]);
    setEdits((e) => { const row = { ...e[reg] }; delete row[field]; return { ...e, [reg]: row }; });
  };
  const togglePublish = () => act(() => api.assignments.setMarksPublished(a.id, !a.marksPublished), ["assignments"]);
  const download = (path, name) => act(() => downloadFile(path, name), []);
  const submittedCount = activeStudents.filter((s) => subs[s.reg]).length;
  const lateCount = activeStudents.filter((s) => subs[s.reg]?.late).length;
  const exportCSV = () => downloadCSV(`${course.code.replace(/\s/g, "")}-${a.title.replace(/\W+/g, "-").toLowerCase()}.csv`, ["Registration No", "Name", "Status", "File", "Submitted at", `Mark (${a.total})`, "Feedback"],
    activeStudents.map((s) => { const sub = subs[s.reg]; return [s.reg, s.name, SUB_PILL[submissionState(a, sub)].label, sub?.file || "", sub ? fmtWhen(sub.at) : "", sub?.mark ?? "", sub?.feedback || ""]; }));
  return (
    <div>
      <BackLink onClick={goBack}>Back to assignments</BackLink>
      <TopBar title={a.title} subtitle={`${course.code} — ${course.title} · due ${fmtWhen(a.due)} · ${a.total} marks`} />
      <Card style={{ marginBottom: SP.xl }}>
        <p style={{ margin: 0, fontSize: 12.5, color: C.body, lineHeight: 1.6 }}>{a.instructions || <i style={{ color: C.mute }}>No instructions added.</i>}</p>
        {a.attachment && <p style={{ margin: "10px 0 0", fontSize: 12, color: C.purpleText, display: "flex", alignItems: "center", gap: 6 }}><Paperclip size={12} /> {a.hasFile ? <button onClick={() => download(api.assignments.filePath(a.id), a.attachment)} style={linkBtn}>{a.attachment}</button> : a.attachment}</p>}
        <div style={{ display: "flex", gap: 6, marginTop: SP.md, flexWrap: "wrap" }}>
          <Pill bg={C.purpleTint} text={C.purpleText}>{submittedCount} of {activeStudents.length} submitted</Pill>
          {lateCount > 0 && <Pill bg={C.amberTint} text={C.amber}>{lateCount} late</Pill>}
          <Pill bg={a.allowLate ? C.greyTint : C.greyTint} text={C.greyText}>{a.allowLate ? "Late submissions accepted" : "No late submissions"}</Pill>
        </div>
      </Card>
      <Card>
        <SectionTitle right={
          <div style={{ display: "flex", gap: SP.sm }}>
            <GhostButton onClick={exportCSV}><Download size={12} /> CSV</GhostButton>
            <PrimaryButton onClick={togglePublish} style={{ height: 32, fontSize: 12, background: a.marksPublished ? C.green : C.purple }}>{a.marksPublished ? <><Check size={12} /> Marks published</> : <><Send size={12} /> Publish marks</>}</PrimaryButton>
          </div>
        }>Submissions</SectionTitle>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr>
                <th style={thStyle}>Student</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle}>File</th>
                <th style={thStyle}>Mark ({a.total})</th>
                <th style={thStyle}>Feedback</th>
              </tr>
            </thead>
            <tbody>
              {activeStudents.map((s) => {
                const sub = subs[s.reg];
                const st = SUB_PILL[submissionState(a, sub)];
                return (
                  <tr key={s.reg}>
                    <td style={tdStyle}>{studentLabel(s)}</td>
                    <td style={tdStyle}><Pill bg={st.bg} text={st.text}>{st.label}</Pill>{sub && <div style={{ fontSize: 10.5, color: C.mute, marginTop: 4 }}>{fmtWhen(sub.at)}</div>}</td>
                    <td style={tdStyle}>{sub ? <span style={{ color: C.purpleText, display: "flex", alignItems: "center", gap: 4 }}><Paperclip size={11} /> {sub.hasFile ? <button onClick={() => download(api.assignments.submissionFilePath(sub.id), sub.file)} style={linkBtn} title="Download">{sub.file}</button> : sub.file}</span> : <span style={{ color: C.mute }}>—</span>}{sub?.comment && <div style={{ fontSize: 11, color: C.mute, marginTop: 3 }}>“{sub.comment}”</div>}</td>
                    <td style={tdStyle}>{sub ? <input type="number" min={0} max={a.total} value={sub.mark ?? ""} onChange={(e) => setSub(s.reg, { mark: e.target.value === "" ? null : Math.min(a.total, Math.max(0, Number(e.target.value))) })} onBlur={() => saveSub(s.reg, "mark")} style={numInput} /> : <span style={{ color: C.mute }}>—</span>}</td>
                    <td style={tdStyle}>{sub ? <input value={sub.feedback || ""} onChange={(e) => setSub(s.reg, { feedback: e.target.value })} onBlur={() => saveSub(s.reg, "feedback")} placeholder="Optional" style={{ ...inputStyle, padding: "6px 8px", width: "100%", minWidth: 160 }} /> : <span style={{ color: C.mute }}>—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

const linkBtn = { border: "none", background: "transparent", padding: 0, cursor: "pointer", color: C.purpleText, fontSize: "inherit", fontFamily: "inherit", textDecoration: "underline", textUnderlineOffset: 2 };
