import React, { useState, useEffect, useRef } from "react";
import { Check, Download, ShieldCheck, ShieldAlert, Lock, Send, Unlock, History } from "lucide-react";
import { api } from "../../api";
import { TopBar } from "../../components/layout";
import { Card, ConfirmModal, GhostButton, NotEligiblePill, Pill, PrimaryButton, SearchInput, SectionTitle, SemesterPicker, TextPromptModal, defaultSemesterId } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { notEligible } from "../../lib/attendance";
import { INSTITUTE, REPORT_STAGES, STATUS_PILL, isLocked } from "../../lib/constants";
import { courseTag, scopeCourses, studentLabel, fmtDateTime } from "../../lib/helpers";
import { MIDTERM_METHODS, exportReportCSV, methodText, reportRows } from "../../lib/reports";
import { C, RADIUS, SP, inputStyle, labelCaps, numInput, tdStyle, thStyle } from "../../theme/tokens";

/*  GRADES — publish → students check → send to office → approved          */
export function ReportStepper({ status }) {
  const stageId = status === "returned" ? "published" : status;
  const idx = REPORT_STAGES.findIndex((s) => s.id === stageId);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      {REPORT_STAGES.map((st, i) => {
        const done = i < idx || status === "approved";
        const current = i === idx && status !== "approved";
        return (
          <React.Fragment key={st.id}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 20, height: 20, borderRadius: "50%", background: done ? C.greenTint : current ? C.purpleTint : C.greyTint, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {done ? <Check size={11} color={C.green} /> : <span style={{ fontSize: 10, fontWeight: 700, color: current ? C.purpleText : C.mute }}>{i + 1}</span>}
              </div>
              <span style={{ fontSize: 11.5, fontWeight: current ? 600 : 500, color: current ? C.ink : done ? C.body : C.mute }}>{st.label}</span>
            </div>
            {i < REPORT_STAGES.length - 1 && <div style={{ width: 22, height: 1, background: C.border }} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export function ReviewPill({ review }) {
  if (!review) return <span style={{ color: C.mute }}>—</span>;
  if (review.state === "query") return <Pill bg={C.pinkTint} text={C.pink}>Query open</Pill>;
  return <Pill bg={C.purpleTint} text={C.purpleText}>Query answered</Pill>;
}

/* The column header where the teacher picks how Midterm 1 and 2 combine:
   best of two, average, or their own weights (the heavier weight always
   goes to the better midterm). */
function MethodPicker({ g, editable, onChange }) {
  const [weight, setWeight] = useState(g.bestWeight);
  useEffect(() => setWeight(g.bestWeight), [g.bestWeight]);
  if (!editable) return <span style={{ display: "block", fontSize: 10, fontWeight: 500, textTransform: "none", letterSpacing: 0, color: C.purpleText, marginTop: 3 }}>{methodText(g)}</span>;
  const w = Math.min(100, Math.max(50, Number(weight) || 50));
  return (
    <div style={{ marginTop: 4, display: "flex", flexDirection: "column", gap: 4, textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>
      <select value={g.midtermMethod} onChange={(e) => onChange(e.target.value, g.bestWeight)} style={{ ...inputStyle, padding: "4px 6px", fontSize: 11, width: 170 }}>
        {MIDTERM_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      {g.midtermMethod === "weighted" && (
        <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10.5, color: C.body }}>
          Best <input type="number" min={50} max={100} step={5} value={weight} onChange={(e) => setWeight(e.target.value)} onBlur={() => w !== g.bestWeight && onChange("weighted", w)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} style={{ ...numInput, width: 46, padding: "2px 4px" }} />% · other {100 - w}%
        </span>
      )}
    </div>
  );
}

export function GradesView({ role, teacherId, allCourses, grades, attendanceData, semesters, me }) {
  const { actOne } = useData();
  const myReg = me.reg;
  const mine = scopeCourses(allCourses, role, teacherId);
  const [semId, setSemId] = useState(() => defaultSemesterId(semesters, mine));
  const sem = semesters.find((s) => s.id === semId);
  const earlier = sem && sem.status !== "active";
  const scope = mine.filter((c) => c.semesterId === semId && c.kind !== "internship");
  const [search, setSearch] = useState("");
  const filtered = scope.filter((c) => (c.code + " " + c.title).toLowerCase().includes(search.toLowerCase()));
  const [courseId, setCourseId] = useState(scope[0]?.id);
  useEffect(() => { if (!filtered.some((c) => c.id === courseId)) setCourseId(filtered[0]?.id); }, [search, semId]); // eslint-disable-line
  const [prompt, setPrompt] = useState(null); // { kind: "query" | "resolve" | "reopen", reg }
  const course = allCourses.find((c) => c.id === courseId);
  // Typed marks show at once and save shortly after typing stops.
  const [typed, setTyped] = useState({}); // { reg: { midterm1?, midterm2?, evaluation? } }
  const saveTimers = useRef({});
  const base = course && grades[course.id];
  const g = base && { ...base, marks: Object.fromEntries([...new Set([...Object.keys(base.marks), ...Object.keys(typed)])].map((reg) => [reg, { midterm1: 0, midterm2: 0, evaluation: 0, ...base.marks[reg], ...typed[reg] }])) };

  const run = (fn, cid = course.id) => actOne(fn, "grades", cid);
  const setField = (reg, field, val) => {
    const max = field === "evaluation" ? 10 : 20;
    const value = Math.min(max, Math.max(0, Number(val) || 0));
    setTyped((t) => ({ ...t, [reg]: { ...t[reg], [field]: value } }));
    const key = `${reg}:${field}`;
    clearTimeout(saveTimers.current[key]);
    const cid = course.id;
    saveTimers.current[key] = setTimeout(async () => {
      await run(() => api.grades.setMarks(cid, reg, { [field]: value }), cid);
      setTyped((t) => { const row = { ...t[reg] }; delete row[field]; const n = { ...t }; if (Object.keys(row).length) n[reg] = row; else delete n[reg]; return n; });
    }, 500);
  };
  const setMethod = (method, weight) => run(() => api.grades.setMethod(course.id, method, weight));
  const publish = () => run(() => api.grades.publish(course.id));
  const backToDraft = () => run(() => api.grades.backToDraft(course.id));
  const reopen = () => actOne(() => api.grades.reopen(course.id), "grades", course.id, ["semesters"]);
  const resolve = (reg, reply) => run(() => api.grades.answer(course.id, reg, reply));
  const send = () => run(() => api.grades.send(course.id));
  const queryMine = (note) => run(() => api.grades.query(course.id, note));

  const allRows = course && g ? reportRows(course, g, attendanceData) : [];
  const rows = role === "teacher" ? allRows : allRows.filter((r) => r.reg === myReg);
  const openQueries = allRows.filter((r) => r.review?.state === "query").length;
  const inReview = g && (g.status === "published" || g.status === "returned");
  const editable = role === "teacher" && g && !isLocked(g);
  const myRow = rows[0];
  const showQueries = role === "teacher" && g && g.status !== "draft";
  const cols = 7 + (showQueries ? 1 : 0);

  return (
    <div>
      <TopBar title="Grades" subtitle={null} />
      <SemesterPicker semesters={semesters} courses={mine} value={semId} onChange={setSemId} />
      <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by course code or title" style={{ maxWidth: 320, marginBottom: SP.lg }} />
      <div style={{ display: "flex", gap: SP.sm, marginBottom: SP.xl, flexWrap: "wrap" }}>
        {filtered.map((c) => <GhostButton key={c.id} active={courseId === c.id} onClick={() => setCourseId(c.id)}>{courseTag(c, role)}</GhostButton>)}
      </div>

      {role === "teacher" && earlier && (
        <div style={{ padding: "10px 14px", borderRadius: RADIUS.sm + 2, background: C.purpleTint, color: C.purpleText, fontSize: 12, marginBottom: SP.lg, display: "flex", gap: SP.sm, alignItems: "center" }}>
          <History size={14} /> {sem.name} has ended. You can still edit these marks; a report that was sent or approved has to be reopened first and sent to the {INSTITUTE.short} office again.
        </div>
      )}
      {scope.length === 0 && <p style={{ fontSize: 12.5, color: C.mute }}>{role === "teacher" ? "No courses assigned to you in this semester." : "You aren't enrolled in any courses in this semester."}</p>}
      {course && g && (
        <Card>
          <SectionTitle right={
            <div style={{ display: "flex", gap: SP.sm, alignItems: "center" }}>
              <Pill bg={STATUS_PILL[g.status].bg} text={STATUS_PILL[g.status].text}>{STATUS_PILL[g.status].label}</Pill>
              {role === "teacher" && <GhostButton onClick={() => exportReportCSV(course, allRows)}><Download size={12} /> CSV</GhostButton>}
            </div>
          }>
            Continuous assessment — {courseTag(course, role)}{earlier ? ` · ${sem.name}` : ""}
          </SectionTitle>

          {role === "teacher" && <div style={{ marginBottom: SP.lg }}><ReportStepper status={g.status} /></div>}

          {role === "teacher" && g.status === "returned" && (
            <div style={{ padding: "10px 14px", borderRadius: RADIUS.sm + 2, background: C.pinkTint, marginBottom: SP.lg, fontSize: 12.5, color: C.pink }}>
              <b>Returned by the IICT office:</b> {g.returnNote}
            </div>
          )}

          {role === "student" && g.status === "draft" ? (
            <p style={{ fontSize: 12.5, color: C.mute, margin: 0 }}>Your teacher hasn't published marks for this course yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Student</th>
                    <th style={thStyle}>Midterm 1 (20)</th>
                    <th style={thStyle}>Midterm 2 (20)</th>
                    <th style={{ ...thStyle, background: C.sidebar }}>Midterm (20)<MethodPicker g={g} editable={editable} onChange={setMethod} /></th>
                    <th style={thStyle}>Evaluation (10)</th>
                    <th style={thStyle}>Attendance (10)</th>
                    <th style={thStyle}>Total (40)</th>
                    {showQueries && <th style={thStyle}>Queries</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.reg}>
                      <td style={tdStyle}>{studentLabel(r)}</td>
                      <td style={tdStyle}>{editable ? <input type="number" max={20} min={0} value={r.midterm1} onChange={(e) => setField(r.reg, "midterm1", e.target.value)} style={numInput} /> : r.midterm1}</td>
                      <td style={tdStyle}>{editable ? <input type="number" max={20} min={0} value={r.midterm2} onChange={(e) => setField(r.reg, "midterm2", e.target.value)} style={numInput} /> : r.midterm2}</td>
                      <td style={{ ...tdStyle, fontWeight: 600, background: C.sidebar }}>{r.midterm}</td>
                      <td style={tdStyle}>{editable ? <input type="number" max={10} min={0} value={r.evaluation} onChange={(e) => setField(r.reg, "evaluation", e.target.value)} style={numInput} /> : r.evaluation}</td>
                      <td style={tdStyle}>
                        {r.attMark} <span style={{ color: notEligible(r.pct) ? C.red : C.mute, fontSize: 10.5 }}>{r.pct != null ? `(${r.pct}%)` : ""}</span>
                        {notEligible(r.pct) && <div style={{ marginTop: 4 }}><NotEligiblePill /></div>}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{r.total}</td>
                      {showQueries && (
                        <td style={tdStyle}>
                          <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                            <ReviewPill review={r.review} />
                            {r.review?.note && <span style={{ fontSize: 11, color: C.mute, maxWidth: 260 }}>“{r.review.note}”</span>}
                            {r.review?.state === "query" && !isLocked(g) && <GhostButton onClick={() => setPrompt({ kind: "resolve", reg: r.reg })} style={{ height: 26, fontSize: 11 }}>Answer query</GhostButton>}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={cols} style={{ ...tdStyle, color: C.mute }}>No active students yet.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
          {role === "teacher" && <p style={{ margin: `${SP.sm}px 0 0`, fontSize: 11, color: C.mute }}>The {INSTITUTE.short} office receives only the combined midterm, evaluation, attendance and total, not Midterm 1 and 2.</p>}

          {role === "teacher" && (() => {
            const low = allRows.filter((r) => notEligible(r.pct));
            return low.length > 0 && !isLocked(g) && (
              <div style={{ marginTop: SP.lg, padding: "10px 14px", borderRadius: RADIUS.sm + 2, background: C.redTint, color: C.red, fontSize: 12.5, display: "flex", gap: SP.sm, alignItems: "flex-start" }}>
                <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span><b>{low.length} {low.length === 1 ? "student has" : "students have"} attendance below 50%</b> and {low.length === 1 ? "is" : "are"} not eligible for the exam: {low.map((r) => `${r.name} (${r.pct}%)`).join(", ")}. Their attendance mark is 0.</span>
              </div>
            );
          })()}

          {role === "teacher" && (
            <div style={{ marginTop: SP.lg, display: "flex", alignItems: "center", gap: SP.md, flexWrap: "wrap" }}>
              {g.status === "draft" && (
                <>
                  <PrimaryButton onClick={publish} disabled={allRows.length === 0}><Send size={13} /> Publish to students</PrimaryButton>
                  <span style={{ fontSize: 11.5, color: C.mute }}>Students will see only their own marks and can raise a query if something looks wrong.</span>
                </>
              )}
              {inReview && (
                <>
                  <PrimaryButton onClick={send}><Send size={13} /> Send final report to {INSTITUTE.short} office</PrimaryButton>
                  {g.status === "published" && <GhostButton onClick={backToDraft} style={{ height: 36 }}>Back to draft</GhostButton>}
                  {openQueries > 0 && <span style={{ fontSize: 11.5, color: C.mute }}>{openQueries} open {openQueries === 1 ? "query" : "queries"}. Answering is optional before sending.</span>}
                </>
              )}
              {g.status === "submitted" && <span style={{ fontSize: 12, color: C.purpleText, display: "flex", alignItems: "center", gap: 6 }}><Lock size={12} /> Sent to the {INSTITUTE.short} office. Marks and attendance are locked while it's reviewed.</span>}
              {g.status === "approved" && <span style={{ fontSize: 12, color: C.green, display: "flex", alignItems: "center", gap: 6 }}><ShieldCheck size={13} /> Approved by the {INSTITUTE.short} office.</span>}
              {isLocked(g) && <GhostButton onClick={() => setPrompt({ kind: "reopen" })} style={{ height: 32 }}><Unlock size={12} /> Reopen to edit</GhostButton>}
            </div>
          )}

          {role === "student" && myRow && g.status !== "draft" && (
            <div style={{ marginTop: SP.lg, padding: "12px 14px", borderRadius: RADIUS.md, border: `0.5px solid ${C.border}`, background: C.sidebar }}>
              <p style={{ margin: `0 0 ${SP.sm}px`, fontSize: 11.5, color: C.mute }}>Midterm mark: {methodText(g).toLowerCase()}.</p>
              {inReview && !myRow.review && (
                <div style={{ display: "flex", alignItems: "center", gap: SP.sm, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5, color: C.body, flex: 1 }}>Something wrong with your marks? Let your teacher know before they send the final report to the {INSTITUTE.short} office.</span>
                  <GhostButton onClick={() => setPrompt({ kind: "query" })} style={{ height: 36 }}>Raise a query</GhostButton>
                </div>
              )}
              {inReview && myRow.review?.state === "query" && <span style={{ fontSize: 12.5, color: C.pink }}>Your query was sent: “{myRow.review.note}” Waiting for your teacher's answer.</span>}
              {inReview && myRow.review?.state === "answered" && (
                <div style={{ display: "flex", alignItems: "center", gap: SP.sm, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5, color: C.body, flex: 1 }}><b>Teacher's answer:</b> {myRow.review.reply}</span>
                  <GhostButton onClick={() => setPrompt({ kind: "query" })} style={{ height: 36 }}>Still wrong</GhostButton>
                </div>
              )}
              {g.status === "submitted" && <span style={{ fontSize: 12.5, color: C.purpleText }}>Final marks were sent to the {INSTITUTE.short} office and are waiting for approval.</span>}
              {g.status === "approved" && <span style={{ fontSize: 12.5, color: C.green }}>Final. Approved by the {INSTITUTE.short} office.</span>}
            </div>
          )}

          {role === "teacher" && g.history.length > 0 && (
            <details style={{ marginTop: SP.lg, borderTop: `0.5px solid ${C.border}`, paddingTop: SP.md }}>
              <summary style={{ ...labelCaps, cursor: "pointer", marginBottom: SP.sm }}>History ({g.history.length})</summary>
              {g.history.slice().reverse().map((h, i) => <p key={i} style={{ margin: "0 0 4px", fontSize: 11.5, color: C.body }}><span style={{ color: C.mute }}>{fmtDateTime(h.at)} ·</span> {h.text}</p>)}
            </details>
          )}
        </Card>
      )}

      {prompt?.kind === "query" && <TextPromptModal title="Raise a query" label="What looks wrong?" placeholder="e.g. My Midterm 2 was 17, not 15" confirmLabel="Send to teacher" onClose={() => setPrompt(null)} onConfirm={queryMine} />}
      {prompt?.kind === "resolve" && <TextPromptModal title="Answer query" intro={<>“{g.reviews[prompt.reg]?.note}” <br /><span style={{ color: C.mute, fontSize: 11.5 }}>Fix the marks in the table first if needed.</span></>} label="Your answer" placeholder="e.g. Corrected your evaluation to 8." confirmLabel="Send answer" onClose={() => setPrompt(null)} onConfirm={(reply) => resolve(prompt.reg, reply)} />}
      {prompt?.kind === "reopen" && <ConfirmModal danger={false} title="Reopen this report" message={`The report goes back to draft so you can change marks and attendance. ${g.status === "approved" ? "Its approval is withdrawn: " : ""}you'll need to publish it and send it to the ${INSTITUTE.short} office again.`} confirmLabel="Reopen" onClose={() => setPrompt(null)} onConfirm={reopen} />}
    </div>
  );
}
