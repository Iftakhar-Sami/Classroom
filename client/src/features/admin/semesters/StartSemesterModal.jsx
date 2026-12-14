import React, { useEffect, useState } from "react";
import { ArrowRight, GraduationCap, AlertTriangle, Undo2 } from "lucide-react";
import { api } from "../../../api";
import { GhostButton, Modal, Pill, PrimaryButton } from "../../../components/ui";
import { C, RADIUS, SP, inputStyle, labelCaps, labelStyle } from "../../../theme/tokens";

/* "Spring 2027" after "Fall 2026", "Fall 2027" after "Spring 2027". */
export function suggestNextName(current) {
  const m = /^(spring|fall)\s+(\d{4})$/i.exec(current || "");
  if (!m) return "";
  return m[1].toLowerCase() === "fall" ? `Spring ${Number(m[2]) + 1}` : `Fall ${m[2]}`;
}

/* Starting a semester changes every batch at once, so it takes two steps:
   1. Review: what happens to each batch, which courses it gets, and what is
      still open in the semester that ends.
   2. Confirm: type the name of the semester that ends.
   Afterwards the start can still be undone until anything happens in the
   new semester (see the running semester's page). */
export function StartSemesterModal({ semesters, onClose, onStart }) {
  const [step, setStep] = useState(1);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.semesters.preview().then((p) => { setPreview(p); setName(suggestNextName(p.current?.name)); }).catch((e) => setError(e.message));
  }, []);

  const current = preview?.current;
  const nameTaken = semesters.some((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  const nameOk = name.trim().length >= 2 && !nameTaken;
  const confirmOk = !current || typed.trim().toLowerCase() === current.name.toLowerCase();
  const moving = preview?.batches.filter((b) => !b.graduates) || [];
  const graduating = preview?.batches.filter((b) => b.graduates) || [];

  const start = async () => {
    setBusy(true);
    const ok = await onStart(name.trim(), current?.name ? typed.trim() : undefined);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal title={step === 1 ? "Start the next semester: review" : "Start the next semester: confirm"} onClose={onClose} width={580}>
      {!preview && !error && <p style={{ fontSize: 12.5, color: C.mute }}>Checking what would change…</p>}
      {error && <p style={{ fontSize: 12.5, color: C.red }}>{error}</p>}
      {preview && step === 1 && (
        <div style={{ display: "flex", flexDirection: "column", gap: SP.md, fontSize: 12.5, color: C.body }}>
          <div>
            <label style={labelStyle}>New semester name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Spring 2027" style={{ ...inputStyle, width: "100%" }} />
            {nameTaken && <p style={{ fontSize: 11, color: C.pink, margin: "6px 0 0" }}>There is already a semester with that name.</p>}
          </div>
          <div>
            <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>What happens to each batch</p>
            <div style={{ border: `0.5px solid ${C.border}`, borderRadius: RADIUS.md, overflow: "hidden" }}>
              {preview.batches.map((b, i) => (
                <div key={b.id} style={{ display: "flex", alignItems: "center", gap: SP.sm, padding: "9px 12px", borderTop: i ? `0.5px solid ${C.border}` : "none", background: b.graduates ? C.greenTint : C.card }}>
                  <span style={{ fontWeight: 600, color: C.ink, width: 84 }}>{b.name}</span>
                  <span style={{ width: 96 }}>{b.fromLabel}</span>
                  <ArrowRight size={12} color={C.mute} />
                  {b.graduates
                    ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: C.green, fontWeight: 600 }}><GraduationCap size={13} /> Graduates</span>
                    : <span style={{ fontWeight: 600, color: C.ink }}>{b.toLabel}</span>}
                  <span style={{ marginLeft: "auto", fontSize: 11.5, color: C.mute }}>{b.graduates ? "no new courses" : `${b.courses} ${b.courses === 1 ? "course" : "courses"} · ${b.credits} cr`}</span>
                </div>
              ))}
              {preview.batches.length === 0 && <p style={{ margin: 0, padding: 12, color: C.mute }}>No running batches.</p>}
            </div>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            {current && <li><b>{current.name}</b> ends. Its courses stay editable for teachers.</li>}
            <li>A new draft routine is generated. Teachers and students see it only after you publish it.</li>
            {current && current.pending > 0 && (
              <li style={{ color: C.amber }}>
                <AlertTriangle size={12} style={{ verticalAlign: -2 }} /> {current.pending} {current.pending === 1 ? "result is" : "results are"} not approved yet. {current.name} stays open for them.
              </li>
            )}
            {current && current.routineStatus !== "published" && <li style={{ color: C.amber }}><AlertTriangle size={12} style={{ verticalAlign: -2 }} /> The {current.name} routine was never published.</li>}
          </ul>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: SP.sm }}>
            <GhostButton onClick={onClose}>Cancel</GhostButton>
            <PrimaryButton onClick={() => setStep(2)} disabled={!nameOk}>Continue</PrimaryButton>
          </div>
        </div>
      )}
      {preview && step === 2 && (
        <div style={{ display: "flex", flexDirection: "column", gap: SP.md, fontSize: 12.5, color: C.body, lineHeight: 1.55 }}>
          <p style={{ margin: 0 }}>
            {moving.length} {moving.length === 1 ? "batch moves" : "batches move"} up a semester
            {graduating.length > 0 && <>, and <b>{graduating.map((b) => b.name).join(", ")}</b> {graduating.length === 1 ? "graduates" : "graduate"}</>}.
            {" "}<b>{name.trim()}</b> becomes the running semester.
          </p>
          {current && (
            <div>
              <label style={labelStyle}>Type <b style={{ color: C.ink }}>{current.name}</b> to confirm it ends now</label>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus placeholder={current.name} style={{ ...inputStyle, width: "100%" }} />
            </div>
          )}
          <p style={{ margin: 0, fontSize: 11.5, color: C.mute, display: "flex", gap: 6 }}>
            <Undo2 size={13} style={{ flexShrink: 0, marginTop: 2 }} />
            If this was a mistake, you can undo it from {name.trim()}'s page until the routine is published or anyone starts using the new semester.
          </p>
          <div style={{ display: "flex", justifyContent: "space-between", gap: SP.sm }}>
            <GhostButton onClick={() => setStep(1)}>Back</GhostButton>
            <PrimaryButton onClick={start} disabled={!confirmOk || busy} style={{ background: confirmOk ? C.pink : undefined }}>
              {busy ? "Starting…" : current ? `End ${current.name} and start ${name.trim()}` : `Start ${name.trim()}`}
            </PrimaryButton>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function UndoStartCard({ sem, onUndo }) {
  const undo = sem.undo;
  if (!undo) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: SP.md, padding: "12px 16px", borderRadius: RADIUS.md, border: `0.5px dashed ${C.border}`, marginBottom: SP.xl, fontSize: 12, color: C.body }}>
      <Undo2 size={15} color={undo.possible ? C.purpleText : C.mute} />
      <span style={{ flex: 1 }}>
        {undo.possible
          ? <>Started by mistake? Nothing has happened in {sem.name} yet, so you can still go back to {undo.previous}.</>
          : <>This start is final because {undo.reasons[0]}{undo.reasons.length > 1 ? ` (and ${undo.reasons.length - 1} more)` : ""}.</>}
      </span>
      {undo.possible && <GhostButton onClick={onUndo}>Undo start</GhostButton>}
      {!undo.possible && <Pill bg={C.greyTint} text={C.greyText}>Final</Pill>}
    </div>
  );
}
