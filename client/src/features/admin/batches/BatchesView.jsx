import React, { useMemo, useRef, useState } from "react";
import { Plus, Upload, UserPlus, Trash2, Users, GraduationCap, FileUp, ChevronRight } from "lucide-react";
import { api } from "../../../api";
import { TopBar } from "../../../components/layout";
import { ActionMenu, BackLink, Card, ConfirmModal, GhostButton, Modal, Pill, PrimaryButton, SearchInput } from "../../../components/ui";
import { useData } from "../../../data/DataContext";
import { C, RADIUS, SP, inputStyle, labelCaps, labelStyle, tdStyle, thStyle } from "../../../theme/tokens";

/* Suggests the next intake from the newest batch: "SWE 2024" / "2024-25"
   → "SWE 2025" / "2025-26". */
function nextBatch(batches) {
  const newest = batches.map((b) => ({ b, year: Number((b.session || "").slice(0, 4)) || Number((b.name.match(/\d{4}/) || [])[0]) || 0 })).sort((x, y) => y.year - x.year)[0];
  const year = newest?.year ? newest.year + 1 : new Date().getFullYear();
  const prefix = newest ? newest.b.name.replace(/\s*\d{4}.*$/, "") : "SWE";
  return { name: `${prefix} ${year}`.trim(), session: `${year}-${String((year + 1) % 100).padStart(2, "0")}` };
}

function FilePick({ file, setFile, label = "Student list (.csv or .pdf)" }) {
  const ref = useRef(null);
  return (
    <div>
      <label style={labelStyle}>{label}</label>
      <input ref={ref} type="file" accept=".csv,.pdf,text/csv,application/pdf" style={{ display: "none" }} onChange={(e) => setFile(e.target.files?.[0] || null)} />
      <button type="button" onClick={() => ref.current?.click()} style={{ width: "100%", border: `1px dashed ${C.border}`, borderRadius: RADIUS.md, background: C.sidebar, padding: "18px 14px", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, color: C.body, fontSize: 12.5 }}>
        <FileUp size={18} color={C.purpleText} />
        {file ? <b style={{ color: C.ink }}>{file.name}</b> : "Choose a CSV or PDF file"}
        <span style={{ fontSize: 11, color: C.mute }}>Each row needs a 10-digit registration number and the student's name.</span>
      </button>
    </div>
  );
}

function ImportResult({ result, onClose }) {
  return (
    <Modal title={result.title} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.sm, fontSize: 12.5, color: C.body, lineHeight: 1.55 }}>
        {result.lines.map((l, i) => <p key={i} style={{ margin: 0 }}>{l}</p>)}
        {result.problems?.length > 0 && (
          <div style={{ padding: "10px 12px", borderRadius: RADIUS.sm + 2, background: C.amberTint, color: C.amber, fontSize: 12 }}>
            <b>Rows skipped:</b> {result.problems.slice(0, 8).join("; ")}{result.problems.length > 8 ? ` and ${result.problems.length - 8} more` : ""}
          </div>
        )}
        <PrimaryButton onClick={onClose} style={{ marginTop: SP.sm, alignSelf: "flex-start" }}>Done</PrimaryButton>
      </div>
    </Modal>
  );
}
const importLines = (r) => [
  `${r.added} ${r.added === 1 ? "student was" : "students were"} added to ${r.batch.name}.`,
  ...(r.skipped.length ? [`${r.skipped.length} already in a batch and left as they were: ${r.skipped.slice(0, 6).join(", ")}${r.skipped.length > 6 ? "…" : ""}`] : []),
];

/* Adding a batch changes the running semester (new courses, new routine
   rows), so it takes two steps: fill in and review what will happen, then
   type the batch name to confirm. */
function AddBatchModal({ batches, semester, onClose, onDone }) {
  const { act } = useData();
  const suggestion = useMemo(() => nextBatch(batches), [batches]);
  const [name, setName] = useState(suggestion.name);
  const [session, setSession] = useState(suggestion.session);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(null);
  const [typed, setTyped] = useState("");
  const sessionOk = /^\d{4}-\d{2}$/.test(session.trim());
  const taken = batches.some((b) => b.name.toLowerCase() === name.trim().toLowerCase());
  const toReview = async () => {
    setBusy(true);
    const r = await act(() => api.batches.preview({ name: name.trim(), session: session.trim(), file }), []);
    setBusy(false);
    if (r) { setReview(r); setTyped(""); }
  };
  const submit = async () => {
    setBusy(true);
    const r = await act(() => api.batches.create({ name: name.trim(), session: session.trim(), file, confirm: typed.trim() }), ["batches", "students", "courses", "routine", "semesters"]);
    setBusy(false);
    if (r) onDone(r);
  };
  if (review) {
    const skipped = review.students.filter((s) => s.inBatch);
    const confirmOk = typed.trim().toLowerCase() === review.name.toLowerCase();
    return (
      <Modal title={`Add ${review.name}: review`} onClose={onClose} width={540}>
        <div style={{ display: "flex", flexDirection: "column", gap: SP.md, fontSize: 12.5, color: C.body, lineHeight: 1.55 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: SP.sm }}>
            {[["Session", review.session], ["Starts in", review.semester ? `1st semester, ${review.semester}` : "Next semester"], ["Students", review.newStudents]].map(([k, v]) => (
              <div key={k} style={{ background: C.sidebar, borderRadius: RADIUS.md, padding: "10px 12px" }}><p style={{ ...labelCaps, margin: 0 }}>{k}</p><p style={{ margin: "3px 0 0", fontWeight: 600, color: C.ink }}>{v}</p></div>
            ))}
          </div>
          {review.students.length > 0 ? (
            <div>
              <p style={{ ...labelCaps, margin: `0 0 6px` }}>From {file?.name}</p>
              <div style={{ maxHeight: 150, overflowY: "auto", border: `0.5px solid ${C.border}`, borderRadius: RADIUS.md }}>
                {review.students.map((s) => (
                  <div key={s.reg} style={{ display: "flex", gap: SP.sm, padding: "6px 12px", borderTop: `0.5px solid ${C.border}`, fontSize: 12, opacity: s.inBatch ? 0.55 : 1 }}>
                    <span style={{ width: 92, fontVariantNumeric: "tabular-nums" }}>{s.reg}</span>
                    <span style={{ flex: 1, color: C.ink }}>{s.name}</span>
                    {s.inBatch && <span style={{ color: C.amber }}>already in {s.inBatch}, skipped</span>}
                  </div>
                ))}
              </div>
            </div>
          ) : <p style={{ margin: 0, color: C.amber }}>No student list attached. The batch starts empty; you can import students later.</p>}
          {(skipped.length > 0 || review.problems.length > 0) && (
            <p style={{ margin: 0, color: C.amber, fontSize: 12 }}>
              {skipped.length > 0 && <>{skipped.length} already in another batch will be left there. </>}
              {review.problems.length > 0 && <>{review.problems.length} rows couldn't be read: {review.problems.slice(0, 3).join("; ")}{review.problems.length > 3 ? "…" : ""}</>}
            </p>
          )}
          {review.semester && (
            <p style={{ margin: 0 }}>
              It gets {review.courses.length} first-semester courses ({review.courses.map((c) => c.code).join(", ")}). Its students are enrolled in them, and its classes are added to the {review.semester} draft routine.
            </p>
          )}
          <div>
            <label style={labelStyle}>Type <b style={{ color: C.ink }}>{review.name}</b> to confirm</label>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus placeholder={review.name} style={{ ...inputStyle, width: "100%" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <GhostButton onClick={() => setReview(null)}>Back</GhostButton>
            <PrimaryButton onClick={submit} disabled={!confirmOk || busy}>{busy ? "Adding…" : `Add ${review.name}`}</PrimaryButton>
          </div>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title="Add a batch" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SP.md }}>
          <div>
            <label style={labelStyle}>Batch name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} style={{ ...inputStyle, width: "100%" }} />
            {taken && <p style={{ fontSize: 11, color: C.pink, margin: "6px 0 0" }}>That batch already exists.</p>}
          </div>
          <div>
            <label style={labelStyle}>Session</label>
            <input value={session} onChange={(e) => setSession(e.target.value)} placeholder="2025-26" style={{ ...inputStyle, width: "100%" }} />
            {!sessionOk && session && <p style={{ fontSize: 11, color: C.pink, margin: "6px 0 0" }}>Use the form 2025-26.</p>}
          </div>
        </div>
        <FilePick file={file} setFile={setFile} />
        <div style={{ padding: "10px 12px", borderRadius: RADIUS.sm + 2, background: C.purpleTint, color: C.purpleText, fontSize: 12, lineHeight: 1.5 }}>
          {semester
            ? <>The batch starts in the <b>1st semester</b> of {semester.name}. You'll review the students and courses before anything is saved.</>
            : <>The batch starts in the <b>1st semester</b> when the next semester starts.</>}
        </div>
        <PrimaryButton onClick={toReview} disabled={busy || !name.trim() || taken || !sessionOk}>{busy ? "Reading…" : "Review"}</PrimaryButton>
      </div>
    </Modal>
  );
}

/* Removing a batch is only for one added by mistake: the server allows it
   only while nothing depends on it, and the name must be typed. */
function RemoveBatchModal({ batch, onClose, onRemoved }) {
  const { act } = useData();
  const [check, setCheck] = useState(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  React.useEffect(() => { api.batches.removal(batch.id).then(setCheck).catch((e) => setCheck({ possible: false, reasons: [e.message] })); }, [batch.id]);
  const ok = typed.trim() === batch.name;
  return (
    <Modal title={`Remove ${batch.name}`} onClose={onClose} width={480}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md, fontSize: 12.5, color: C.body, lineHeight: 1.55 }}>
        {!check && <p style={{ margin: 0, color: C.mute }}>Checking what depends on {batch.name}…</p>}
        {check && !check.possible && (
          <>
            <p style={{ margin: 0 }}>{batch.name} can't be removed because {check.reasons.join(", ")}. Removing is only for a batch added by mistake, before anyone uses it.</p>
            <GhostButton onClick={onClose} style={{ alignSelf: "flex-start" }}>Close</GhostButton>
          </>
        )}
        {check?.possible && (
          <>
            <div style={{ padding: "10px 12px", borderRadius: RADIUS.sm + 2, background: C.redTint, color: C.red }}>
              This permanently deletes {batch.name} with its {check.willDelete.students} {check.willDelete.students === 1 ? "student" : "students"}, {check.willDelete.courses} course {check.willDelete.courses === 1 ? "offering" : "offerings"} and {check.willDelete.sessions} routine {check.willDelete.sessions === 1 ? "class" : "classes"}. It can't be undone.
            </div>
            <div>
              <label style={labelStyle}>Type <b style={{ color: C.ink }}>{batch.name}</b> exactly to remove it</label>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus placeholder={batch.name} style={{ ...inputStyle, width: "100%" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <GhostButton onClick={onClose}>Keep it</GhostButton>
              <PrimaryButton disabled={!ok || busy} style={{ background: ok ? C.red : undefined }} onClick={async () => {
                setBusy(true);
                const r = await act(() => api.batches.remove(batch.id, typed.trim()), ["batches", "students", "courses", "routine", "semesters"]);
                setBusy(false);
                if (r) onRemoved();
              }}><Trash2 size={13} /> Remove {batch.name}</PrimaryButton>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function ImportModal({ batch, onClose, onDone }) {
  const { act } = useData();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={`Import students into ${batch.name}`} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <FilePick file={file} setFile={setFile} />
        <PrimaryButton disabled={!file || busy} onClick={async () => {
          setBusy(true);
          const r = await act(() => api.batches.importStudents(batch.id, file), ["batches", "students"]);
          setBusy(false);
          if (r) onDone(r);
        }}><Upload size={13} /> {busy ? "Importing…" : "Import"}</PrimaryButton>
      </div>
    </Modal>
  );
}

function StudentModal({ batch, onClose, onSave }) {
  const [reg, setReg] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const regOk = /^\d{10}$/.test(reg.trim());
  return (
    <Modal title={`Add a student to ${batch.name}`} onClose={onClose} width={420}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div>
          <label style={labelStyle}>Registration number</label>
          <input value={reg} onChange={(e) => setReg(e.target.value)} placeholder="10 digits" style={{ ...inputStyle, width: "100%" }} />
          {reg && !regOk && <p style={{ fontSize: 11, color: C.pink, margin: "6px 0 0" }}>Use the 10-digit registration number.</p>}
        </div>
        <div>
          <label style={labelStyle}>Full name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} style={{ ...inputStyle, width: "100%" }} />
        </div>
        <PrimaryButton disabled={busy || !regOk || name.trim().length < 2} onClick={async () => {
          setBusy(true);
          const ok = await onSave({ reg: reg.trim(), name: name.trim() });
          setBusy(false);
          if (ok) onClose();
        }}>Add student</PrimaryButton>
        <p style={{ fontSize: 11, color: C.mute, margin: `-${SP.xs}px 0 0` }}>They're enrolled in {batch.name}'s courses of the running semester right away.</p>
      </div>
    </Modal>
  );
}

function BatchDetail({ batch, students, goBack }) {
  const { act } = useData();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingBatch, setRemovingBatch] = useState(false);
  const [importing, setImporting] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [result, setResult] = useState(null);
  const list = students.filter((s) => s.batchId === batch.id);
  const q = search.trim().toLowerCase();
  const rows = list.filter((s) => !q || s.name.toLowerCase().includes(q) || s.reg.includes(q));
  const RELOAD = ["students", "batches", "courses"];

  return (
    <div>
      <BackLink onClick={goBack}>All batches</BackLink>
      <TopBar
        title={batch.name}
        subtitle={`Session ${batch.session} · ${batch.status === "graduated" ? "Graduated" : batch.levelLabel} · ${list.length} students`}
        right={batch.status !== "graduated" && (
          <div style={{ display: "flex", gap: SP.sm }}>
            <GhostButton onClick={() => setRemovingBatch(true)} style={{ height: 36, color: C.red }}><Trash2 size={13} /> Remove batch</GhostButton>
            <GhostButton onClick={() => setImporting(true)} style={{ height: 36 }}><Upload size={13} /> Import CSV or PDF</GhostButton>
            <PrimaryButton onClick={() => setAdding(true)}><UserPlus size={13} /> Add student</PrimaryButton>
          </div>
        )}
      />
      <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a student by name or registration no." style={{ maxWidth: 360, marginBottom: SP.lg }} />
      <Card style={{ padding: 0, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr><th style={thStyle}>Registration no.</th><th style={thStyle}>Name</th><th style={thStyle}>Account</th><th style={{ ...thStyle, width: 40 }} /></tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.reg} style={{ opacity: s.status === "active" ? 1 : 0.6 }}>
                <td style={{ ...tdStyle, fontVariantNumeric: "tabular-nums" }}>{s.reg}</td>
                <td style={tdStyle}>{s.name}</td>
                <td style={{ ...tdStyle, color: s.hasAccount ? C.green : C.mute }}>{s.hasAccount ? "Signed up" : "Not yet"}</td>
                <td style={tdStyle}>
                  <ActionMenu items={[{ label: "Remove from batch", icon: Trash2, color: C.red, onClick: () => setRemoving(s) }]} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={4} style={{ ...tdStyle, color: C.mute }}>{list.length ? "No student matches your search." : "No students yet. Import a list or add them one by one."}</td></tr>}
          </tbody>
        </table>
      </Card>

      {adding && <StudentModal batch={batch} onClose={() => setAdding(false)} onSave={(d) => act(() => api.students.create({ ...d, batchId: batch.id }), RELOAD)} />}
      {removingBatch && <RemoveBatchModal batch={batch} onClose={() => setRemovingBatch(false)} onRemoved={() => { setRemovingBatch(false); goBack(); }} />}
      {importing && <ImportModal batch={batch} onClose={() => setImporting(false)} onDone={(r) => { setImporting(false); setResult({ title: "Import finished", lines: importLines(r), problems: r.problems }); }} />}
      {removing && <ConfirmModal title="Remove student" message={`Remove ${removing.name} (${removing.reg}) from ${batch.name}? Their enrollments and marks are removed too.`} confirmLabel="Remove" onClose={() => setRemoving(null)} onConfirm={() => act(() => api.students.remove(removing.reg), RELOAD)} />}
      {result && <ImportResult result={result} onClose={() => setResult(null)} />}
    </div>
  );
}

export function BatchesView({ batches, students, semester }) {
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [result, setResult] = useState(null);
  const open = batches.find((b) => b.id === openId);
  if (open) {
    return (
      <>
        <BatchDetail batch={open} students={students} goBack={() => setOpenId(null)} />
        {result && <ImportResult result={result} onClose={() => setResult(null)} />}
      </>
    );
  }

  // Search looks at batch names only.
  const q = search.trim().toLowerCase();
  const rows = batches.filter((b) => !q || b.name.toLowerCase().includes(q));
  const running = rows.filter((b) => b.status === "active");
  const graduated = rows.filter((b) => b.status === "graduated");

  const card = (b) => (
    <button key={b.id} onClick={() => setOpenId(b.id)} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", border: `0.5px solid ${C.border}`, borderRadius: RADIUS.xl, background: C.card, padding: "18px 20px", display: "flex", flexDirection: "column", gap: SP.md }}>
      <div style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
        <div style={{ width: 36, height: 36, borderRadius: RADIUS.md, background: b.status === "active" ? C.purpleTint : C.greyTint, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {b.status === "active" ? <Users size={16} color={C.purpleText} /> : <GraduationCap size={16} color={C.greyText} />}
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: C.ink }}>{b.name}</p>
          <p style={{ margin: "2px 0 0", fontSize: 11.5, color: C.mute }}>Session {b.session}</p>
        </div>
        <ChevronRight size={14} color={C.mute} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: SP.sm, flexWrap: "wrap" }}>
        {b.status === "active" ? <Pill bg={C.purpleTint} text={C.purpleText}>{b.levelLabel}</Pill> : <Pill bg={C.greyTint} text={C.greyText}>Graduated</Pill>}
        <span style={{ fontSize: 12, color: C.body }}>{b.studentCount} students</span>
        <span style={{ fontSize: 11.5, color: C.mute }}>· {b.accountCount} signed up</span>
      </div>
    </button>
  );

  return (
    <div>
      <TopBar title="Batches" subtitle={null} />
      <div style={{ display: "flex", gap: SP.md, marginBottom: SP.xl, alignItems: "center", flexWrap: "wrap" }}>
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search for a batch, e.g. SWE 2023" style={{ flex: "0 1 320px" }} />
        <PrimaryButton onClick={() => setAdding(true)} style={{ marginLeft: "auto" }}><Plus size={13} /> Add batch</PrimaryButton>
      </div>
      {rows.length === 0 && <p style={{ fontSize: 12.5, color: C.mute }}>{batches.length ? "No batch matches your search." : "No batches yet."}</p>}
      {running.length > 0 && (
        <>
          <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>Running</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: SP.lg, marginBottom: SP.xl }}>{running.map(card)}</div>
        </>
      )}
      {graduated.length > 0 && (
        <>
          <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>Graduated</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: SP.lg }}>{graduated.map(card)}</div>
        </>
      )}
      {adding && <AddBatchModal batches={batches} semester={semester} onClose={() => setAdding(false)} onDone={(r) => {
        setAdding(false);
        setResult({
          title: `${r.batch.name} added`,
          lines: [
            ...importLines(r),
            r.semester ? `It's in the 1st semester of ${r.semester} with ${r.courses} courses, and its classes were added to the draft routine. Publish the routine again when you're ready.` : "It starts in the 1st semester when the next semester begins.",
          ],
          problems: r.problems,
        });
        setOpenId(r.batch.id);
      }} />}
      {result && <ImportResult result={result} onClose={() => setResult(null)} />}
    </div>
  );
}
