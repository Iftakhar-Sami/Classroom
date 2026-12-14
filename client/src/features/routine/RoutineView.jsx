import React, { useState } from "react";
import { Plus, RotateCcw, Clock3, Send, Wand2, ShieldAlert, CalendarClock, Download, DoorOpen, FlaskConical, X, FileText } from "lucide-react";
import { api } from "../../api";
import { downloadFile } from "../../api/client";
import { TopBar } from "../../components/layout";
import { Card, ConfirmModal, GhostButton, Pill, PrimaryButton } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { TODAY_NAME, WEEK, hhmm, hourMarks, laneLayout, timeRange, toMin } from "../../lib/constants";
import { initialsOf, to12h } from "../../lib/helpers";
import { C, RADIUS, SP, inputStyle, labelCaps, labelStyle, tdStyle, thStyle } from "../../theme/tokens";
import { CancelModal, SessionMenu, SessionModal, UndoModal } from "./SessionModals";
import { TeacherAssignment } from "./TeacherAssignment";

const RELOAD = ["routine", "courses", "announcements", "semesters"];

const PX_PER_MIN = 1.5;

/* Day columns for one batch (office), one teacher or one student. Each class
   is as tall as it is long: a 9:00–1:00 class covers four hours. */
function WeekGrid({ sessions, role, canManage, canEditSession, onEdit, onCancel, onDelete, onUndo, onHide, showBatch }) {
  const byDay = Object.fromEntries(WEEK.map((d) => [d, sessions.filter((s) => s.day === d)]));
  const days = WEEK.filter((d) => d !== "Fri" || byDay.Fri.length);
  const range = timeRange(sessions);
  const height = (range.to - range.from) * PX_PER_MIN;
  const y = (t) => (toMin(t) - range.from) * PX_PER_MIN;
  return (
    <div style={{ display: "grid", gridTemplateColumns: `58px repeat(${days.length}, minmax(130px, 1fr))`, gap: SP.sm, overflowX: "auto", paddingBottom: SP.md }}>
      <div />
      {days.map((d) => (
        <div key={d} style={{ display: "flex", justifyContent: "center", paddingBottom: SP.sm }}>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: C.ink, background: d === TODAY_NAME ? C.purpleTint : "transparent", padding: "3px 12px", borderRadius: 20 }}>{d}</span>
        </div>
      ))}
      <div style={{ position: "relative", height }}>
        {hourMarks(range).map((m) => <span key={m} style={{ position: "absolute", top: (m - range.from) * PX_PER_MIN - 6, right: 6, fontSize: 10, color: C.mute, whiteSpace: "nowrap" }}>{to12h(hhmm(m))}</span>)}
      </div>
      {days.map((d) => {
        const { lanes, of } = laneLayout(byDay[d]);
        return (
          <div key={d} style={{ position: "relative", height, background: d === TODAY_NAME ? C.sidebar : "transparent", borderRadius: RADIUS.md }}>
            {hourMarks(range).map((m) => <div key={m} style={{ position: "absolute", left: 0, right: 0, top: (m - range.from) * PX_PER_MIN, borderTop: `0.5px dashed ${C.border}` }} />)}
            {byDay[d].map((s) => {
              const lane = of.get(s.id);
              return (
                <div key={s.id} title={`${s.code} · ${s.title} · ${to12h(s.start)}–${to12h(s.end)} · ${s.room}`} style={{
                  position: "absolute", top: y(s.start) + 1, height: Math.max(y(s.end) - y(s.start) - 2, 24),
                  left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)`, boxSizing: "border-box",
                  padding: "8px 10px", overflow: "hidden", borderRadius: RADIUS.md, border: `0.5px solid ${C.border}`,
                  borderLeft: `3px solid ${s.cancelled ? C.mute : s.extra ? C.amber : C.purple}`, background: s.cancelled ? C.greyTint : C.card,
                }}>
                  <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: s.cancelled ? C.mute : C.ink, textDecoration: s.cancelled ? "line-through" : "none", paddingRight: 18 }}>{s.code}</p>
                  <p style={{ margin: "1px 0 0", fontSize: 11, color: C.body, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.title}</p>
                  {showBatch && <p style={{ margin: "1px 0 0", fontSize: 10.5, color: C.purpleText, fontWeight: 600 }}>{s.batch}</p>}
                  <p style={{ margin: "3px 0 0", fontSize: 11, color: C.mute }}>{to12h(s.start)} – {to12h(s.end)} · {s.room}</p>
                  {role !== "teacher" && <p style={{ margin: "1px 0 0", fontSize: 11, color: s.teacherName ? C.mute : C.pink }}>{s.teacherName || "No teacher yet"}</p>}
                  {(s.extra || (canManage && s.clash) || (role === "student" && s.joined === false)) && (
                    <div style={{ marginTop: 4, display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {s.extra && <Pill bg={C.amberTint} text={C.amber}>Extra</Pill>}
                      {canManage && s.clash && <span title={s.clash}><Pill bg={C.redTint} text={C.red}>Clash</Pill></span>}
                      {role === "student" && s.joined === false && <span title="This class is in your batch's routine. Join the course from the Courses page."><Pill bg={C.greyTint} text={C.greyText}>Not joined</Pill></span>}
                    </div>
                  )}
                  {s.cancelled && <p style={{ margin: "4px 0 0", fontSize: 10.5, color: C.mute, fontWeight: 600 }}>Cancelled{s.cancelReason ? ` — ${s.cancelReason}` : ""}</p>}
                  {canManage && (
                    <div style={{ position: "absolute", top: 6, right: 6 }}>
                      {!s.cancelled ? (
                        <SessionMenu onEdit={canEditSession(s) ? () => onEdit(s) : null} onCancel={() => onCancel(s)} onDelete={canEditSession(s) ? () => onDelete(s) : null} />
                      ) : (
                        <button onClick={() => onUndo(s)} title="Undo cancellation" style={{ border: "none", background: "transparent", cursor: "pointer", color: C.mute, display: "flex" }}><RotateCcw size={12} /></button>
                      )}
                    </div>
                  )}
                  {role === "student" && (
                    <button onClick={() => onHide(s)} title="Hide from my routine" style={{ position: "absolute", top: 8, right: 8, border: "none", background: "transparent", cursor: "pointer", color: C.mute, display: "flex" }}><Clock3 size={13} /></button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/* A teacher's or student's own week: a column per day with the day's
   classes as cards in time order, the way the personal routine always
   looked. Times are on each card. */
function PersonalWeek({ sessions, role, canManage, canEditSession, onEdit, onCancel, onDelete, onUndo, onHide, showBatch }) {
  const byDay = Object.fromEntries(WEEK.map((d) => [d, sessions.filter((s) => s.day === d).sort((a, b) => a.start.localeCompare(b.start))]));
  const days = WEEK.filter((d) => d !== "Fri" || byDay.Fri.length);
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${days.length}, 1fr)`, gap: SP.md }}>
      {days.map((d) => {
        const isToday = d === TODAY_NAME;
        return (
          <div key={d} style={{ background: isToday ? C.sidebar : "transparent", borderRadius: RADIUS.lg, padding: isToday ? "10px 8px" : "10px 0" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: SP.md }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: C.ink, background: isToday ? C.card : "transparent", padding: isToday ? "3px 12px" : 0, borderRadius: 20, border: isToday ? `0.5px solid ${C.border}` : "none" }}>{d}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: SP.sm, minHeight: 120 }}>
              {byDay[d].length === 0 && <div style={{ border: `1px dashed ${C.border}`, borderRadius: RADIUS.sm + 2, minHeight: 60 }} />}
              {byDay[d].map((s) => (
                <Card key={s.id} style={{ padding: "12px 13px", position: "relative", background: s.cancelled ? C.greyTint : C.card, borderRadius: RADIUS.md }}>
                  <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: s.cancelled ? C.mute : C.ink, textDecoration: s.cancelled ? "line-through" : "none", paddingRight: 18 }}>{s.code}</p>
                  <p style={{ margin: "2px 0 0", fontSize: 11, color: C.body }}>{s.title}</p>
                  {showBatch && <p style={{ margin: "2px 0 0", fontSize: 10.5, color: C.purpleText, fontWeight: 600 }}>{s.batch}</p>}
                  <p style={{ margin: "4px 0 0", fontSize: 11, color: C.mute }}>{to12h(s.start)} – {to12h(s.end)} · {s.room}</p>
                  {role !== "teacher" && <p style={{ margin: "2px 0 0", fontSize: 11, color: s.teacherName ? C.mute : C.pink }}>{s.teacherName || "No teacher yet"}</p>}
                  {(s.extra || (canManage && s.clash) || (role === "student" && s.joined === false)) && (
                    <div style={{ marginTop: 6, display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {s.extra && <Pill bg={C.amberTint} text={C.amber}>Extra</Pill>}
                      {canManage && s.clash && <span title={s.clash}><Pill bg={C.redTint} text={C.red}>Clash</Pill></span>}
                      {role === "student" && s.joined === false && <span title="This class is in your batch's routine. Join the course from the Courses page."><Pill bg={C.greyTint} text={C.greyText}>Not joined</Pill></span>}
                    </div>
                  )}
                  {s.cancelled && <p style={{ margin: "6px 0 0", fontSize: 10.5, color: C.mute, fontWeight: 600 }}>Cancelled{s.cancelReason ? ` — ${s.cancelReason}` : ""}</p>}
                  {canManage && (
                    <div style={{ position: "absolute", top: 8, right: 8 }}>
                      {!s.cancelled ? (
                        <SessionMenu onEdit={canEditSession(s) ? () => onEdit(s) : null} onCancel={() => onCancel(s)} onDelete={canEditSession(s) ? () => onDelete(s) : null} />
                      ) : (
                        <button onClick={() => onUndo(s)} title="Undo cancellation" style={{ border: "none", background: "transparent", cursor: "pointer", color: C.mute, display: "flex" }}><RotateCcw size={12} /></button>
                      )}
                    </div>
                  )}
                  {role === "student" && (
                    <button onClick={() => onHide(s)} title="Hide from my routine" style={{ position: "absolute", top: 10, right: 10, border: "none", background: "transparent", cursor: "pointer", color: C.mute, display: "flex" }}><Clock3 size={13} /></button>
                  )}
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* The generalized routine: every batch in one table, a row per day and
   batch and a time axis across, the same layout as the PDF. A class is as
   wide as it is long; classes that overlap in a row are stacked. */
function GeneralRoutine({ routine, onOpen }) {
  const days = WEEK.filter((d) => d !== "Fri" || routine.sessions.some((s) => s.day === "Fri"));
  const range = timeRange(routine.sessions);
  const pct = (t) => ((toMin(t) - range.from) / (range.to - range.from)) * 100;
  const marks = hourMarks(range);
  const LANE = 44;
  if (!routine.batches.length) return <p style={{ fontSize: 12.5, color: C.mute }}>No batches are running this semester.</p>;
  const cols = "70px 110px minmax(760px, 1fr)";
  const lines = (
    <>
      {marks.map((m) => <div key={m} style={{ position: "absolute", top: 0, bottom: 0, left: `${((m - range.from) / (range.to - range.from)) * 100}%`, borderLeft: `0.5px solid ${C.border}` }} />)}
      {marks.slice(0, -1).map((m) => <div key={`h${m}`} style={{ position: "absolute", top: 0, bottom: 0, left: `${((m + 30 - range.from) / (range.to - range.from)) * 100}%`, borderLeft: `0.5px dashed ${C.greyTint}` }} />)}
    </>
  );
  return (
    <div style={{ overflowX: "auto", border: `0.5px solid ${C.border}`, borderRadius: RADIUS.lg, background: C.card }}>
      <div style={{ display: "grid", gridTemplateColumns: cols, minWidth: 940 }}>
        <div style={{ ...thStyle }}>Day</div>
        <div style={{ ...thStyle }}>Batch</div>
        <div style={{ ...thStyle, position: "relative", height: 34, padding: 0 }}>
          {marks.slice(0, -1).map((m) => <span key={m} style={{ position: "absolute", left: `calc(${((m - range.from) / (range.to - range.from)) * 100}% + 4px)`, top: 11 }}>{to12h(hhmm(m))}</span>)}
        </div>
        {days.map((day) => routine.batches.map((b, bi) => {
          const list = routine.sessions.filter((s) => s.day === day && s.batchId === b.id);
          const { lanes, of } = laneLayout(list);
          const today = day === TODAY_NAME ? C.sidebar : undefined;
          const top = bi === 0 ? `0.5px solid ${C.border}` : `0.5px solid ${C.border}`;
          return (
            <React.Fragment key={day + b.id}>
              <div style={{ ...tdStyle, fontWeight: 700, borderTop: bi === 0 ? top : "none", borderRight: `0.5px solid ${C.border}`, background: today }}>{bi === 0 ? day : ""}</div>
              <div style={{ ...tdStyle, padding: "8px 12px", borderTop: top, borderRight: `0.5px solid ${C.border}`, background: today }}>
                <div style={{ fontWeight: 600, fontSize: 11.5 }}>{b.name}</div>
                <div style={{ fontSize: 10.5, color: C.mute }}>{b.levelLabel}</div>
              </div>
              <div style={{ position: "relative", height: lanes * LANE + 8, borderTop: top, background: today }}>
                {lines}
                {list.map((s) => (
                  <button key={s.id} onClick={() => onOpen(s)} title={s.clash || `${s.title} · ${to12h(s.start)}–${to12h(s.end)}`} style={{
                    all: "unset", cursor: "pointer", position: "absolute", boxSizing: "border-box", overflow: "hidden",
                    left: `calc(${pct(s.start)}% + 2px)`, width: `calc(${pct(s.end) - pct(s.start)}% - 4px)`, top: 4 + of.get(s.id) * LANE, height: LANE - 4,
                    padding: "4px 7px", borderRadius: RADIUS.sm, fontSize: 11.5,
                    background: s.clash ? C.redTint : s.cancelled ? C.greyTint : C.purpleTint, color: s.clash ? C.red : s.cancelled ? C.mute : C.purple,
                  }}>
                    <div style={{ fontWeight: 700, textDecoration: s.cancelled ? "line-through" : "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.code} <span style={{ fontWeight: 400, fontSize: 10, opacity: 0.85 }}>{to12h(s.start)}–{to12h(s.end)}</span></div>
                    <div style={{ fontSize: 10.5, opacity: 0.85, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.room}{s.teacherName ? ` · ${initialsOf(s.teacherName)}` : " · —"}</div>
                  </button>
                ))}
              </div>
            </React.Fragment>
          );
        }))}
      </div>
    </div>
  );
}

/* The institute's room list. The routine template and every class take
   their room from here. */
function RoomsPanel({ rooms }) {
  const { act } = useData();
  const [name, setName] = useState("");
  const [kind, setKind] = useState("classroom");
  const [removing, setRemoving] = useState(null);
  const taken = rooms.some((r) => r.name.toLowerCase() === name.trim().toLowerCase());
  const add = async () => {
    const ok = await act(() => api.rooms.create({ name: name.trim(), kind }), ["rooms"]);
    if (ok) setName("");
  };
  const group = (k) => rooms.filter((r) => r.kind === k);
  return (
    <div style={{ maxWidth: 760 }}>
      <Card style={{ display: "flex", gap: SP.sm, alignItems: "flex-end", flexWrap: "wrap", marginBottom: SP.lg }}>
        <div style={{ flex: "1 1 200px" }}>
          <label style={labelStyle}>Room name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && !taken && add()} placeholder="e.g. Room 305 or Lab 4" style={{ ...inputStyle, width: "100%" }} />
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <GhostButton active={kind === "classroom"} onClick={() => setKind("classroom")}><DoorOpen size={12} /> Classroom</GhostButton>
          <GhostButton active={kind === "lab"} onClick={() => setKind("lab")}><FlaskConical size={12} /> Lab</GhostButton>
        </div>
        <PrimaryButton onClick={add} disabled={!name.trim() || taken}><Plus size={13} /> Add room</PrimaryButton>
        {taken && <p style={{ flexBasis: "100%", margin: 0, fontSize: 11.5, color: C.pink }}>That room is already in the list.</p>}
      </Card>
      {[["classroom", "Classrooms", "Theory classes. Each batch gets a home classroom in the template."], ["lab", "Labs", "Lab classes, in 3-hour blocks."]].map(([k, label, hint]) => (
        <div key={k} style={{ marginBottom: SP.lg }}>
          <p style={{ ...labelCaps, margin: `0 0 4px` }}>{label} · {group(k).length}</p>
          <p style={{ fontSize: 11.5, color: C.mute, margin: `0 0 ${SP.sm}px` }}>{hint}</p>
          <div style={{ display: "flex", gap: SP.sm, flexWrap: "wrap" }}>
            {group(k).map((r) => (
              <span key={r.id} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 8px 6px 12px", borderRadius: RADIUS.md, border: `0.5px solid ${C.border}`, background: C.card, fontSize: 12.5, color: C.ink }}>
                {r.name}
                <span style={{ fontSize: 10.5, color: C.mute }}>{r.sessions} {r.sessions === 1 ? "class" : "classes"}</span>
                <button onClick={() => setRemoving(r)} title={`Remove ${r.name}`} style={{ border: "none", background: "transparent", cursor: "pointer", color: C.mute, display: "flex", padding: 2 }}><X size={12} /></button>
              </span>
            ))}
            {group(k).length === 0 && <span style={{ fontSize: 12, color: C.mute }}>None yet.</span>}
          </div>
        </div>
      ))}
      {removing && <ConfirmModal title={`Remove ${removing.name}`} message={removing.sessions ? `${removing.sessions} ${removing.sessions === 1 ? "class is" : "classes are"} booked in ${removing.name}. They keep the room until you move them, but it can't be picked for new classes and the template won't use it.` : `${removing.name} won't be offered for new classes or used by the template.`} confirmLabel="Remove room" onClose={() => setRemoving(null)} onConfirm={() => act(() => api.rooms.remove(removing.id), ["rooms"])} />}
    </div>
  );
}

function StatusPill({ routine }) {
  if (!routine.semester) return null;
  if (routine.semester.routineStatus !== "published") return <Pill bg={C.amberTint} text={C.amber}>Draft · not sent yet</Pill>;
  if (routine.semester.changedSincePublish) return <Pill bg={C.pinkTint} text={C.pink}>Changed since publishing</Pill>;
  return <Pill bg={C.greenTint} text={C.green}>Published {new Date(routine.semester.publishedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</Pill>;
}

function AdminRoutine({ routine, courses, teachers, announcements, rooms }) {
  const { act } = useData();
  const [tab, setTab] = useState("general");
  const [batchId, setBatchId] = useState(routine.batches[0]?.id);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [undoing, setUndoing] = useState(null);
  const [confirm, setConfirm] = useState(null); // "generate" | "publish"
  const sem = routine.semester;
  if (!sem) return <p style={{ fontSize: 12.5, color: C.mute }}>Start a semester first. Its routine template is generated automatically.</p>;
  const published = sem.routineStatus === "published";
  const latestNotice = announcements.find((a) => a.category === "routine" && a.hasFile);
  const clashes = routine.sessions.filter((s) => s.clash).length;
  const batchCourses = courses.filter((c) => c.batchId === batchId && c.kind !== "internship");
  const batchSessions = routine.sessions.filter((s) => s.batchId === batchId);

  const save = (fn) => fn.then(() => act(async () => {}, RELOAD));
  return (
    <>
      <Card style={{ marginBottom: SP.lg, display: "flex", alignItems: "center", gap: SP.lg, flexWrap: "wrap" }}>
        <CalendarClock size={20} color={C.purpleText} />
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ display: "flex", alignItems: "center", gap: SP.sm, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13.5, fontWeight: 600, color: C.ink }}>{sem.name} routine</span>
            <StatusPill routine={routine} />
            {clashes > 0 && <Pill bg={C.redTint} text={C.red}>{clashes} clashing {clashes === 1 ? "class" : "classes"}</Pill>}
          </div>
          <p style={{ margin: "4px 0 0", fontSize: 11.5, color: C.mute }}>
            {published
              ? sem.changedSincePublish ? "Teachers and students still see the last published version's PDF. Publish again to send the changes." : "Teachers and students see their part of this routine. The PDF is on the notice board."
              : "Only the IICT office sees this draft. Publishing sends it to every teacher and student and posts the PDF as a notice."}
          </p>
        </div>
        <GhostButton onClick={() => act(() => downloadFile(api.routine.pdfPath(), `routine-${sem.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`), [])} title="The routine as it stands now, before publishing"><FileText size={12} /> Preview PDF</GhostButton>
        {latestNotice && <GhostButton onClick={() => act(() => downloadFile(api.announcements.filePath(latestNotice.id), latestNotice.attachment), [])}><Download size={12} /> Published PDF</GhostButton>}
        <GhostButton onClick={() => setConfirm("generate")}><Wand2 size={12} /> Regenerate template</GhostButton>
        <PrimaryButton onClick={() => setConfirm("publish")} disabled={!routine.sessions.length || (published && !sem.changedSincePublish)}><Send size={13} /> {published ? "Publish changes" : "Publish routine"}</PrimaryButton>
      </Card>

      <div style={{ display: "flex", gap: 6, marginBottom: SP.lg, flexWrap: "wrap" }}>
        <GhostButton active={tab === "general"} onClick={() => setTab("general")}>Generalized routine</GhostButton>
        <GhostButton active={tab === "batch"} onClick={() => setTab("batch")}>Edit by batch</GhostButton>
        <GhostButton active={tab === "teachers"} onClick={() => setTab("teachers")}>Teacher assignment</GhostButton>
        <GhostButton active={tab === "rooms"} onClick={() => setTab("rooms")}><DoorOpen size={12} /> Rooms</GhostButton>
      </div>

      {tab === "general" && (
        <>
          <GeneralRoutine routine={routine} onOpen={(s) => setEditing(s)} />
          <p style={{ fontSize: 11.5, color: C.mute, margin: `${SP.sm}px 0 0` }}>Each class spans its real time. Click one to move it or change its times. Initials are the course teacher; red means a clash with another class (same room, teacher or batch).</p>
        </>
      )}
      {tab === "batch" && (
        <>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: SP.lg }}>
            <span style={{ ...labelCaps, marginRight: 2 }}>Batch</span>
            {routine.batches.map((b) => <GhostButton key={b.id} active={batchId === b.id} onClick={() => setBatchId(b.id)}>{b.name} · {b.levelLabel}</GhostButton>)}
            <div style={{ flex: 1 }} />
            {batchCourses.length > 0 && <PrimaryButton onClick={() => setAdding(true)}><Plus size={13} /> Add class</PrimaryButton>}
          </div>
          <WeekGrid sessions={batchSessions} role="admin" canManage canEditSession={() => true} onEdit={setEditing} onCancel={setCancelling} onDelete={(s) => act(() => api.routine.remove(s.id), RELOAD)} onUndo={setUndoing} />
        </>
      )}
      {tab === "teachers" && <TeacherAssignment routine={routine} courses={courses} teachers={teachers} />}
      {tab === "rooms" && <RoomsPanel rooms={rooms} />}

      {adding && <SessionModal rooms={rooms} courses={batchCourses} onClose={() => setAdding(false)} onSave={(slot, force) => save(api.routine.add({ ...slot, force }))} />}
      {editing && <SessionModal rooms={rooms} courses={courses.filter((c) => c.id === editing.courseId)} initial={editing} onClose={() => setEditing(null)} onSave={(slot, force) => save(api.routine.update(editing.id, { ...slot, force }))} />}
      {cancelling && <CancelModal onClose={() => setCancelling(null)} onConfirm={(reason) => act(() => api.routine.cancel(cancelling.id, reason), RELOAD)} />}
      {undoing && <UndoModal onClose={() => setUndoing(null)} onConfirm={() => act(() => api.routine.reinstate(undoing.id), RELOAD)} />}
      {confirm === "generate" && <ConfirmModal title="Regenerate the routine template" message={`This builds a new, shuffled layout for every main class of ${sem.name}: days, times and rooms change each time you regenerate, still without room, teacher or batch clashes. Your manual changes to the main routine are replaced. Teachers' extra sessions stay.${published ? " The published version stays with teachers and students until you publish again." : ""}`} confirmLabel="Regenerate" onClose={() => setConfirm(null)} onConfirm={() => act(() => api.routine.generate(), RELOAD)} />}
      {confirm === "publish" && <ConfirmModal danger={false} title={published ? "Publish the updated routine" : "Publish the routine"} message={<>Every teacher gets the classes of their courses and every student the classes of their batch on their Routine page. A PDF of the full routine is posted as an {sem.name} notice from the IICT office.{clashes > 0 && <span style={{ display: "flex", gap: 6, marginTop: 8, color: C.red }}><ShieldAlert size={14} /> {clashes} classes still clash.</span>}</>} confirmLabel={published ? "Publish changes" : "Publish"} onClose={() => setConfirm(null)} onConfirm={() => act(() => api.routine.publish(), RELOAD)} />}
    </>
  );
}

export function RoutineView({ role, teacherId, courses, routine, teachers, announcements, me, rooms }) {
  const { act } = useData();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [undoing, setUndoing] = useState(null);
  const [showHidden, setShowHidden] = useState(false);

  if (role === "admin") {
    return (
      <div>
        <TopBar title="Routine" subtitle={null} />
        <AdminRoutine routine={routine} courses={courses} teachers={teachers} announcements={announcements} rooms={rooms} />
      </div>
    );
  }

  const sem = routine.semester;
  const visible = routine.sessions.filter((s) => role !== "student" || !s.hidden);
  const hidden = routine.sessions.filter((s) => role === "student" && s.hidden);
  const myCourses = courses.filter((c) => c.teacherId === teacherId && c.kind !== "internship");
  const save = (fn) => fn.then(() => act(async () => {}, RELOAD));
  const title = role === "student" ? `Weekly routine${me.batch ? ` — ${me.batch}` : ""}` : "My weekly routine";

  return (
    <div>
      <TopBar title={title} subtitle={sem ? `${sem.name}${role === "student" && me.levelLabel ? ` · ${me.levelLabel}` : ""}` : null} />
      {sem && !routine.published && (
        <Card style={{ marginBottom: SP.lg, background: C.amberTint, borderColor: "transparent", color: C.amber, fontSize: 12.5 }}>
          The IICT office hasn't published the {sem.name} routine yet. Your classes show up here as soon as it does.
        </Card>
      )}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: SP.lg, flexWrap: "wrap", gap: SP.sm }}>
        {role === "teacher" && myCourses.length > 0 ? (
          <div style={{ display: "flex", alignItems: "center", gap: SP.md }}>
            <PrimaryButton onClick={() => setAdding(true)}><Plus size={13} /> Add extra session</PrimaryButton>
            <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: C.mute }}><Pill bg={C.amberTint} text={C.amber}>Extra</Pill> sessions you added</span>
          </div>
        ) : <span style={{ fontSize: 11.5, color: C.mute }}>{role === "student" ? "Your batch's classes and any course you joined from another batch." : null}</span>}
        {hidden.length > 0 && <GhostButton onClick={() => setShowHidden((v) => !v)} active={showHidden}><Clock3 size={12} /> {hidden.length} hidden {hidden.length === 1 ? "class" : "classes"}</GhostButton>}
      </div>
      {showHidden && hidden.length > 0 && (
        <Card style={{ marginBottom: SP.lg, background: C.sidebar }}>
          <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>Hidden from your routine</p>
          {hidden.map((s) => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: C.body, flex: 1 }}>{s.code} — {s.day}, {to12h(s.start)}</span>
              <GhostButton onClick={() => act(() => api.routine.unhide(s.id), ["routine"])} style={{ height: 26, fontSize: 11 }}><RotateCcw size={11} /> Show</GhostButton>
            </div>
          ))}
        </Card>
      )}
      {(routine.published || visible.length > 0) && (
        <PersonalWeek
          sessions={visible} role={role} showBatch={role === "teacher"}
          canManage={role === "teacher"} canEditSession={(s) => s.extra && s.by === teacherId}
          onEdit={setEditing} onCancel={setCancelling} onUndo={setUndoing}
          onDelete={(s) => act(() => api.routine.remove(s.id), RELOAD)}
          onHide={(s) => act(() => api.routine.hide(s.id), ["routine"])}
        />
      )}
      {adding && <SessionModal rooms={rooms} courses={myCourses} onClose={() => setAdding(false)} onSave={(slot, force) => save(api.routine.add({ ...slot, force }))} />}
      {editing && <SessionModal rooms={rooms} courses={myCourses.filter((c) => c.id === editing.courseId)} initial={editing} onClose={() => setEditing(null)} onSave={(slot, force) => save(api.routine.update(editing.id, { ...slot, force }))} />}
      {cancelling && <CancelModal onClose={() => setCancelling(null)} onConfirm={(reason) => act(() => api.routine.cancel(cancelling.id, reason), RELOAD)} />}
      {undoing && <UndoModal onClose={() => setUndoing(null)} onConfirm={() => act(() => api.routine.reinstate(undoing.id), RELOAD)} />}
    </div>
  );
}
