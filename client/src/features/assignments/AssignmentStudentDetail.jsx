import React, { useState, useRef } from "react";
import { Download, Paperclip, Send } from "lucide-react";
import { downloadFile } from "../../api/client";
import { api } from "../../api";
import { TopBar } from "../../components/layout";
import { BackLink, Card, GhostButton, Pill, PrimaryButton, SectionTitle } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { SUB_PILL } from "../../lib/constants";
import { fmtWhen, submissionState } from "../../lib/helpers";
import { C, RADIUS, SP, inputStyle, serif } from "../../theme/tokens";

export function AssignmentStudentDetail({ a, course, sub, goBack }) {
  const { act } = useData();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState("");
  const fileRef = useRef(null);
  const overdue = a.due.getTime() < Date.now();
  const canSubmit = !overdue || a.allowLate;
  const graded = sub && sub.mark != null && a.marksPublished;
  const submit = async () => {
    setBusy(true);
    const ok = await act(() => api.assignments.submit(a.id, { file, comment: comment.trim() }), ["assignments"]);
    setBusy(false);
    if (ok) { setFile(null); setComment(""); if (fileRef.current) fileRef.current.value = ""; }
  };
  const state = SUB_PILL[submissionState(a, sub)];
  return (
    <div>
      <BackLink onClick={goBack}>Back to assignments</BackLink>
      <TopBar title={a.title} subtitle={`${course.code} · due ${fmtWhen(a.due)} · ${a.total} marks`} />
      <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: SP.lg, alignItems: "start" }}>
        <Card>
          <SectionTitle>Instructions</SectionTitle>
          <p style={{ margin: 0, fontSize: 12.5, color: C.body, lineHeight: 1.6 }}>{a.instructions || <i style={{ color: C.mute }}>No instructions added.</i>}</p>
          {a.attachment && <p style={{ margin: "12px 0 0", fontSize: 12, color: C.purpleText, display: "flex", alignItems: "center", gap: 6 }}><Paperclip size={12} /> {a.hasFile ? <GhostButton onClick={() => act(() => downloadFile(api.assignments.filePath(a.id), a.attachment), [])} style={{ height: 26, fontSize: 11.5 }}>{a.attachment} <Download size={11} /></GhostButton> : a.attachment}</p>}
          <p style={{ margin: "12px 0 0", fontSize: 11.5, color: C.mute }}>{a.allowLate ? "Late submissions are accepted but marked as late." : "Submissions close at the deadline."}</p>
        </Card>
        <Card>
          <SectionTitle right={!graded && <Pill bg={state.bg} text={state.text}>{state.label}</Pill>}>Your work</SectionTitle>
          {graded && (
            <div style={{ padding: "12px 14px", borderRadius: RADIUS.md, background: C.greenTint, marginBottom: SP.md }}>
              <p style={{ margin: 0, fontSize: 20, fontFamily: serif, color: C.green, fontWeight: 700 }}>{sub.mark} / {a.total}</p>
              {sub.feedback && <p style={{ margin: "4px 0 0", fontSize: 12, color: C.green }}>{sub.feedback}</p>}
            </div>
          )}
          {sub && (
            <div style={{ fontSize: 12, color: C.body, marginBottom: SP.md }}>
              <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 6, color: C.purpleText }}><Paperclip size={12} /> {sub.file}</p>
              <p style={{ margin: "4px 0 0", color: C.mute }}>Submitted {fmtWhen(sub.at)}{sub.late ? " (late)" : ""}</p>
            </div>
          )}
          {!graded && canSubmit && (
            <div style={{ display: "flex", flexDirection: "column", gap: SP.sm }}>
              <input ref={fileRef} type="file" style={{ display: "none" }} onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <GhostButton onClick={() => fileRef.current?.click()} style={{ height: 36 }}><Paperclip size={12} /> {file?.name || "Choose a file"}</GhostButton>
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} placeholder="Comment for your teacher (optional)" style={{ ...inputStyle, width: "100%", resize: "vertical" }} />
              {overdue && <p style={{ margin: 0, fontSize: 11.5, color: C.amber }}>The deadline has passed. This will be marked late.</p>}
              <PrimaryButton onClick={submit} disabled={!file || busy}><Send size={13} /> {busy ? "Uploading…" : sub ? "Replace submission" : "Submit"}</PrimaryButton>
            </div>
          )}
          {!graded && !canSubmit && !sub && <p style={{ margin: 0, fontSize: 12.5, color: C.red }}>The deadline has passed and this assignment doesn't accept late work.</p>}
          {sub && !graded && <p style={{ margin: `${SP.sm}px 0 0`, fontSize: 11.5, color: C.mute }}>Your mark appears here once your teacher publishes it.</p>}
        </Card>
      </div>
    </div>
  );
}
