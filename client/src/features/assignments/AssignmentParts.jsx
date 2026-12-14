import React, { useState, useRef } from "react";
import { Paperclip } from "lucide-react";
import { Avatar, Card, GhostButton, Modal, Pill, PrimaryButton } from "../../components/ui";
import { SUB_PILL } from "../../lib/constants";
import { courseTag, fmtWhen, submissionState, useCountdown } from "../../lib/helpers";
import { C, SP, inputStyle, labelStyle } from "../../theme/tokens";

export function AssignmentModal({ courses, onClose, onCreate }) {
  const [courseId, setCourseId] = useState(courses[0]?.id);
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [due, setDue] = useState("");
  const [total, setTotal] = useState(10);
  const [allowLate, setAllowLate] = useState(false);
  const [file, setFile] = useState(null);
  const attachment = file?.name || "";
  const fileRef = useRef(null);
  const valid = title.trim() && due && total > 0;
  return (
    <Modal title="New assignment" onClose={onClose} width={520}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div>
          <label style={labelStyle}>Course</label>
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} style={{ ...inputStyle, width: "100%" }}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
          </select>
        </div>
        <div>
          <label style={labelStyle}>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Assignment 4 — binary trees" style={{ ...inputStyle, width: "100%" }} />
        </div>
        <div>
          <label style={labelStyle}>Instructions</label>
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={3} placeholder="What students need to do and submit" style={{ ...inputStyle, width: "100%", resize: "vertical" }} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: SP.md }}>
          <div><label style={labelStyle}>Due</label><input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} style={{ ...inputStyle, width: "100%" }} /></div>
          <div><label style={labelStyle}>Total marks</label><input type="number" min={1} value={total} onChange={(e) => setTotal(Number(e.target.value))} style={{ ...inputStyle, width: "100%" }} /></div>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.body, cursor: "pointer" }}>
          <input type="checkbox" checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} /> Accept late submissions (they're marked as late)
        </label>
        <div>
          <input ref={fileRef} type="file" style={{ display: "none" }} onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <GhostButton onClick={() => fileRef.current?.click()}><Paperclip size={12} /> {attachment || "Attach a spec (optional)"}</GhostButton>
        </div>
        <p style={{ fontSize: 11, color: C.mute, margin: "-4px 0 4px" }}>Students see it on their Assignments and Live deadlines pages. It isn't posted as a notice.</p>
        <PrimaryButton onClick={async () => { if (await onCreate({ courseId, title: title.trim(), instructions: instructions.trim(), due: new Date(due), total, allowLate, file })) onClose(); }} disabled={!valid}>Create assignment</PrimaryButton>
      </div>
    </Modal>
  );
}

export function AssignmentRow({ a, course, role, sub, stats, onOpen }) {
  const countdown = useCountdown(a.due);
  const overdue = a.due.getTime() < Date.now();
  const state = submissionState(a, sub);
  return (
    <Card style={{ padding: "16px 18px", display: "flex", alignItems: "center", gap: SP.lg, marginBottom: SP.sm, cursor: "pointer" }}>
      <div onClick={onOpen} style={{ display: "flex", alignItems: "center", gap: SP.lg, flex: 1, minWidth: 0 }}>
        <Avatar initials={course.initials} tint={course.tint} text={course.tintText} size={34} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: C.ink }}>{a.title}</p>
          <p style={{ margin: "4px 0 0", fontSize: 11.5, color: C.mute }}>{courseTag(course, role)} · due {fmtWhen(a.due)} · {a.total} marks{a.allowLate ? " · late accepted" : ""}</p>
        </div>
        {role === "teacher" ? (
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
            <Pill bg={C.purpleTint} text={C.purpleText}>{stats.submitted} of {stats.total} submitted</Pill>
            {a.marksPublished && <Pill bg={C.greenTint} text={C.green}>Marks published</Pill>}
          </div>
        ) : (
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
            {sub && sub.mark != null && a.marksPublished ? <Pill bg={C.greenTint} text={C.green}>Marked {sub.mark}/{a.total}</Pill> : <Pill bg={SUB_PILL[state].bg} text={SUB_PILL[state].text}>{SUB_PILL[state].label}</Pill>}
          </div>
        )}
        <span style={{ fontSize: 11.5, fontWeight: 600, color: overdue ? C.mute : C.purpleText, background: overdue ? C.greyTint : C.purpleTint, padding: "6px 12px", borderRadius: 20, flexShrink: 0, whiteSpace: "nowrap" }}>{overdue ? "Closed" : countdown}</span>
      </div>
    </Card>
  );
}
