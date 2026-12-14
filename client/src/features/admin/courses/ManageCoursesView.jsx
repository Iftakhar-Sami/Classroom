import React, { useState } from "react";
import { Plus, Pencil, Trash2, Lock, FlaskConical, Briefcase, ChevronRight, ClipboardList } from "lucide-react";
import { api } from "../../../api";
import { TopBar } from "../../../components/layout";
import { ActionMenu, BackLink, Card, ConfirmModal, GhostButton, Modal, PrimaryButton } from "../../../components/ui";
import { useData } from "../../../data/DataContext";
import { INTERNSHIP_LEVEL, LEVELS } from "../../../lib/constants";
import { levelLabel } from "../../../lib/helpers";
import { C, RADIUS, SP, inputStyle, labelCaps, labelStyle, tdStyle, thStyle } from "../../../theme/tokens";

function CourseModal({ level, initial, catalog, onClose, onSave }) {
  const [code, setCode] = useState(initial?.code || "");
  const [title, setTitle] = useState(initial?.title || "");
  const [credits, setCredits] = useState(initial?.credits ?? 3);
  const [kind, setKind] = useState(initial?.kind || "theory");
  const [busy, setBusy] = useState(false);
  const taken = catalog.some((c) => c.id !== initial?.id && c.code.toLowerCase() === code.trim().toLowerCase() && c.title.toLowerCase() === title.trim().toLowerCase());
  const valid = code.trim().length >= 2 && title.trim().length >= 2 && Number(credits) >= 0.5 && Number(credits) <= 6 && !taken && !busy;
  return (
    <Modal title={initial ? `Edit ${initial.code}` : `Add a course to the ${levelLabel(level)}`} onClose={onClose} width={440}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SP.md }}>
          <div>
            <label style={labelStyle}>Course code</label>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. SWE0613-1121" style={{ ...inputStyle, width: "100%" }} />
            {taken && <p style={{ fontSize: 11, color: C.pink, margin: "6px 0 0" }}>That course is already in the list.</p>}
          </div>
          <div>
            <label style={labelStyle}>Credits</label>
            <input type="number" step={0.5} min={0.5} max={6} value={credits} onChange={(e) => setCredits(e.target.value)} style={{ ...inputStyle, width: "100%" }} />
          </div>
        </div>
        <div>
          <label style={labelStyle}>Course title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Discrete Mathematics" style={{ ...inputStyle, width: "100%" }} />
        </div>
        <div>
          <label style={labelStyle}>Type</label>
          <div style={{ display: "flex", gap: SP.sm }}>
            <GhostButton active={kind === "theory"} onClick={() => setKind("theory")}>Theory</GhostButton>
            <GhostButton active={kind === "lab"} onClick={() => setKind("lab")}><FlaskConical size={12} /> Lab</GhostButton>
            <GhostButton active={kind === "project"} onClick={() => setKind("project")}><ClipboardList size={12} /> Project / viva</GhostButton>
          </div>
          <p style={{ fontSize: 11, color: C.mute, margin: "6px 0 0" }}>{kind === "lab" ? "Labs get 3-hour blocks in a lab room." : kind === "project" ? "Graded like any course, but gets no weekly classes in the routine." : "Theory courses get 90-minute classes."}</p>
        </div>
        <PrimaryButton disabled={!valid} onClick={async () => {
          setBusy(true);
          const ok = await onSave({ level, code: code.trim(), title: title.trim(), credits: Number(credits), kind });
          setBusy(false);
          if (ok) onClose();
        }}>{initial ? "Save" : "Add course"}</PrimaryButton>
      </div>
    </Modal>
  );
}

/* A compact card per semester level; the course list and its actions are
   on the level's own page. */
function LevelCard({ level, list, here, onOpen }) {
  const locked = level === INTERNSHIP_LEVEL;
  const credits = list.reduce((s, c) => s + c.credits, 0);
  return (
    <button onClick={onOpen} style={{ all: "unset", cursor: "pointer", display: "block" }}>
      <Card style={{ padding: "16px 18px", display: "flex", alignItems: "center", gap: SP.md, background: locked ? C.sidebar : C.card, minHeight: 64 }}>
        <div style={{ width: 38, height: 38, borderRadius: RADIUS.md, background: locked ? C.amberTint : C.purpleTint, color: locked ? C.amber : C.purple, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, flexShrink: 0 }}>{level}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: C.ink, display: "flex", alignItems: "center", gap: 6 }}>{levelLabel(level)}{locked && <Lock size={12} color={C.mute} />}</p>
          <p style={{ margin: "3px 0 0", fontSize: 11.5, color: C.mute }}>{locked ? `Internship and viva · ${credits} credits` : `${list.length} ${list.length === 1 ? "course" : "courses"} · ${credits} credits`}</p>
          <p style={{ margin: "3px 0 0", fontSize: 11.5, color: here.length ? C.green : C.mute }}>{here.length ? `${here.map((b) => b.name).join(", ")} ${here.length === 1 ? "is" : "are"} here` : "No batch here now"}</p>
        </div>
        <ChevronRight size={16} color={C.mute} />
      </Card>
    </button>
  );
}

function LevelDetail({ level, catalog, batches, semester, allCourses, back }) {
  const { act } = useData();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const RELOAD = ["catalog", "courses", "routine", "semesters"];
  const list = catalog.filter((c) => c.level === level);
  const locked = level === INTERNSHIP_LEVEL;
  const here = batches.filter((b) => b.status === "active" && b.level === level);
  const offerings = allCourses.filter((c) => c.semesterId === semester?.id && c.level === level);
  const credits = list.reduce((s, c) => s + c.credits, 0);

  return (
    <div>
      <BackLink onClick={back}>All semesters</BackLink>
      <TopBar
        title={levelLabel(level)}
        subtitle={locked ? `The 18-credit internship and the viva voce, ${credits} credits. After it, the batch graduates.` : `${list.length} ${list.length === 1 ? "course" : "courses"} · ${credits} credits`}
        right={!locked && <PrimaryButton onClick={() => setAdding(true)}><Plus size={13} /> Add course</PrimaryButton>}
      />

      <Card style={{ padding: 0, overflow: "hidden", marginBottom: SP.lg }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead><tr><th style={thStyle}>Code</th><th style={thStyle}>Title</th><th style={thStyle}>Type</th><th style={{ ...thStyle, textAlign: "right" }}>Credits</th>{!locked && <th style={{ ...thStyle, width: 40 }} />}</tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td style={{ ...tdStyle, fontWeight: 600 }}>{c.code}</td>
                <td style={tdStyle}>{c.title}</td>
                <td style={tdStyle}>
                  {c.kind === "lab" ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><FlaskConical size={12} /> Lab</span>
                    : c.kind === "internship" ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Briefcase size={12} /> Internship</span>
                    : c.kind === "project" ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><ClipboardList size={12} /> Project</span> : "Theory"}
                </td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{c.credits}</td>
                {!locked && <td style={tdStyle}><ActionMenu items={[
                  { label: "Edit", icon: Pencil, onClick: () => setEditing(c) },
                  { label: "Remove", icon: Trash2, color: C.red, onClick: () => setRemoving(c) },
                ]} /></td>}
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={5} style={{ ...tdStyle, color: C.mute }}>No courses yet. Add the first one.</td></tr>}
          </tbody>
        </table>
      </Card>

      <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>{semester ? `In ${semester.name}` : "This semester"}</p>
      {here.length === 0 ? (
        <Card style={{ fontSize: 12.5, color: C.mute }}>No batch is in the {levelLabel(level)} right now.</Card>
      ) : here.map((b) => {
        const mine = offerings.filter((c) => c.batchId === b.id);
        return (
          <Card key={b.id} style={{ marginBottom: SP.md }}>
            <p style={{ margin: `0 0 ${SP.sm}px`, fontSize: 13, fontWeight: 600, color: C.ink }}>{b.name} <span style={{ fontWeight: 400, color: C.mute }}>· {b.studentCount ?? 0} students</span></p>
            {mine.map((c) => (
              <div key={c.id} style={{ display: "flex", gap: SP.sm, fontSize: 12, padding: "5px 0", borderTop: `0.5px solid ${C.border}` }}>
                <span style={{ width: 120, flexShrink: 0, fontWeight: 600, color: C.ink }}>{c.code}</span>
                <span style={{ flex: 1, color: C.body }}>{c.title}</span>
                <span style={{ color: c.teacherName ? C.body : C.pink }}>{c.kind === "internship" ? "Internship" : c.teacherName || "No teacher yet"}</span>
              </div>
            ))}
            {mine.length === 0 && <p style={{ margin: 0, fontSize: 12, color: C.mute }}>No courses offered yet.</p>}
          </Card>
        );
      })}
      {!locked && <p style={{ fontSize: 11.5, color: C.mute, margin: `${SP.md}px 0 0` }}>Adding a course here also offers it this semester to the batch at this level. Assign its teacher from Routine → Teacher assignment.</p>}

      {adding && <CourseModal level={level} catalog={catalog} onClose={() => setAdding(false)} onSave={(d) => act(() => api.catalog.create(d), RELOAD)} />}
      {editing && <CourseModal level={editing.level} initial={editing} catalog={catalog} onClose={() => setEditing(null)} onSave={(d) => act(() => api.catalog.update(editing.id, d), RELOAD)} />}
      {removing && <ConfirmModal title="Remove course" message={`Remove ${removing.code} ${removing.title} from the ${levelLabel(removing.level)}? This semester's offering is dropped if no student has joined it yet. Earlier semesters keep their records.`} confirmLabel="Remove course" onClose={() => setRemoving(null)} onConfirm={() => act(() => api.catalog.remove(removing.id), RELOAD)} />}
    </div>
  );
}

/* The programme's course list: one compact card per semester level. Open a
   card to see and change its courses. */
export function ManageCoursesView({ catalog, batches, semester, allCourses, routeId, openItem }) {
  const level = LEVELS.includes(routeId) ? routeId : null;
  if (level) return <LevelDetail level={level} catalog={catalog} batches={batches} semester={semester} allCourses={allCourses} back={() => openItem(null)} />;
  return (
    <div>
      <TopBar title="Courses" subtitle="The course list of each semester. Every batch takes the courses of the semester it's in. Open a semester to add or change its courses." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: SP.lg }}>
        {LEVELS.map((l) => (
          <LevelCard key={l} level={l} list={catalog.filter((c) => c.level === l)} here={batches.filter((b) => b.status === "active" && b.level === l)} onOpen={() => openItem(l)} />
        ))}
      </div>
    </div>
  );
}
