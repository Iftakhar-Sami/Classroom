import React, { useState, useEffect } from "react";
import { Pencil, Trash2, Ban, ShieldAlert } from "lucide-react";
import { api } from "../../api";
import { ActionMenu, Modal, PrimaryButton } from "../../components/ui";
import { WEEK } from "../../lib/constants";
import { to12h } from "../../lib/helpers";
import { C, RADIUS, SP, inputStyle, labelStyle, sans } from "../../theme/tokens";

/* Add or edit a weekly session. The clash check runs on the server as you
   type; a clashing slot needs "Save anyway" (e.g. a combined class). */
export function SessionModal({ courses, rooms = [], initial, onClose, onSave }) {
  const [courseId, setCourseId] = useState(initial?.courseId || courses[0]?.id);
  const [override, setOverride] = useState(false);
  const [day, setDay] = useState(initial?.day || "Mon");
  const [start, setStart] = useState(initial?.start || "09:00");
  const [end, setEnd] = useState(initial?.end || "10:30");
  const [room, setRoom] = useState(initial?.room || "");
  const [clashes, setClashes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const badTime = end <= start;
  const isLab = courses.find((c) => c.id === Number(courseId))?.kind === "lab";
  useEffect(() => {
    if (!room.trim() || badTime || !courseId) { setClashes([]); return; }
    const t = setTimeout(() => {
      api.routine.check({ courseId: Number(courseId), day, start, end, room: room.trim(), ...(initial?.id && { ignoreId: initial.id }) })
        .then((r) => setClashes(r.clashes)).catch(() => setClashes([]));
    }, 250);
    return () => clearTimeout(t);
  }, [courseId, day, start, end, room, badTime, initial?.id]);
  const blocked = saving || !room.trim() || badTime || (clashes.length > 0 && !override);
  const submit = async () => {
    if (blocked) return;
    setSaving(true); setError("");
    try {
      await onSave({ courseId: Number(courseId), day, start, end, room: room.trim() }, override);
      onClose();
    } catch (e) {
      if (e.details?.clashes) setClashes(e.details.clashes);
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? "Edit session" : "Add session"} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div>
          <label style={labelStyle}>Course</label>
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} disabled={!!initial} style={{ ...inputStyle, width: "100%" }}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
        <div>
          <label style={labelStyle}>Weekday</label>
          <select value={day} onChange={(e) => setDay(e.target.value)} style={{ ...inputStyle, width: "100%" }}>
            {WEEK.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SP.md }}>
          <div><label style={labelStyle}>Start time</label><input type="time" value={start} onChange={(e) => setStart(e.target.value)} style={{ ...inputStyle, width: "100%" }} /></div>
          <div><label style={labelStyle}>End time</label><input type="time" value={end} onChange={(e) => setEnd(e.target.value)} style={{ ...inputStyle, width: "100%" }} /></div>
        </div>
        <div>
          <label style={labelStyle}>Room</label>
          <select value={room} onChange={(e) => setRoom(e.target.value)} style={{ ...inputStyle, width: "100%" }}>
            <option value="">Pick a room…</option>
            {[["lab", "Labs"], ["classroom", "Classrooms"]].sort((x) => (isLab ? (x[0] === "lab" ? -1 : 1) : (x[0] === "lab" ? 1 : -1))).map(([k, label]) => (
              <optgroup key={k} label={label}>
                {rooms.filter((r) => r.kind === k).map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
              </optgroup>
            ))}
            {room && !rooms.some((r) => r.name === room) && <option value={room}>{room} (no longer in the list)</option>}
          </select>
          {rooms.length === 0 && <p style={{ fontSize: 11, color: C.mute, margin: "6px 0 0" }}>The room list is empty. The IICT office adds rooms under Routine → Rooms.</p>}
        </div>
        {badTime && <p style={{ fontSize: 11.5, color: C.pink, margin: 0 }}>The class must end after it starts.</p>}
        {clashes.length > 0 && (
          <div style={{ padding: "10px 12px", borderRadius: RADIUS.sm + 2, background: C.redTint, color: C.red, fontSize: 12 }}>
            <p style={{ margin: "0 0 6px", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}><ShieldAlert size={13} /> Clash with {clashes.length} {clashes.length === 1 ? "class" : "classes"}</p>
            {clashes.map((c, i) => <p key={i} style={{ margin: "0 0 3px" }}>{c.code} · {c.day} {to12h(c.start)}–{to12h(c.end)} · {c.reasons.join(", ")}</p>)}
            <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, color: C.body, cursor: "pointer" }}>
              <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} /> Save anyway (e.g. a combined class)
            </label>
          </div>
        )}
        {error && !clashes.length && <p style={{ fontSize: 11.5, color: C.pink, margin: 0 }}>{error}</p>}
        <PrimaryButton onClick={submit} disabled={blocked}>{saving ? "Saving…" : "Save session"}</PrimaryButton>
      </div>
    </Modal>
  );
}

export function CancelModal({ onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  return (
    <Modal title="Cancel this session" onClose={onClose}>
      <p style={{ fontSize: 12.5, color: C.body, margin: "0 0 12px" }}>This will mark the session cancelled on both teacher and student routines and post a notice to Announcements.</p>
      <label style={labelStyle}>Description</label>
      <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Reason for cancellation…" style={{ ...inputStyle, width: "100%", resize: "vertical", marginBottom: SP.md }} />
      <PrimaryButton onClick={() => { onConfirm(reason); onClose(); }} disabled={!reason.trim()} style={{ background: reason.trim() ? C.pink : C.mute }}>Confirm cancellation</PrimaryButton>
    </Modal>
  );
}

export function UndoModal({ onClose, onConfirm }) {
  return (
    <Modal title="Undo cancellation" onClose={onClose}>
      <p style={{ fontSize: 12.5, color: C.body, margin: "0 0 16px" }}>This restores the session on both routines and posts a notice that the class is back on.</p>
      <PrimaryButton onClick={() => { onConfirm(); onClose(); }}>Confirm — restore session</PrimaryButton>
    </Modal>
  );
}

export function SessionMenu({ onEdit, onCancel, onDelete }) {
  // onEdit / onDelete are optional: a teacher can cancel a class from the
  // admin's main routine, but only edit or delete the extra sessions they added.
  return (
    <ActionMenu items={[
      onEdit && { label: "Edit", icon: Pencil, onClick: onEdit },
      { label: "Cancel class", icon: Ban, color: C.pink, onClick: onCancel },
      onDelete && { label: "Delete", icon: Trash2, color: C.red, onClick: onDelete },
    ]} />
  );
}
