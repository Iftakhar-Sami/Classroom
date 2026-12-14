import React, { useState, useRef } from "react";
import { Plus, X, Paperclip, GraduationCap } from "lucide-react";
import { downloadFile } from "../../api/client";
import { api } from "../../api";
import { TopBar } from "../../components/layout";
import { Avatar, Card, GhostButton, Pill, PrimaryButton } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { INSTITUTE } from "../../lib/constants";
import { courseTag, scopeCourses } from "../../lib/helpers";
import { C, CAT_COLOR, SP, inputStyle } from "../../theme/tokens";

/* Who an office notice is for. */
const AUDIENCES = [["all", "Everybody"], ["teachers", "Teachers"], ["students", "Students"]];
const AUDIENCE_LABEL = { all: "Everybody", teachers: "Teachers only", students: "Students only" };

export function AnnouncementsView({ role, teacherId, courses, announcements }) {
  const [courseFilter, setCourseFilter] = useState("all");
  const [catFilter, setCatFilter] = useState("all");
  const [composing, setComposing] = useState(false);
  const scope = scopeCourses(courses, role, teacherId);
  // The admin posts institute-wide notices (courseId null); teachers post to their own courses.
  const blankDraft = () => ({ courseId: role === "admin" ? "" : scope[0]?.id, audience: "all", category: "notice", title: "", description: "", due: "", file: null });
  const [draft, setDraft] = useState(blankDraft);
  const fileRef = useRef(null);
  const canPost = role === "admin" || (role === "teacher" && scope.length > 0);

  const { teachers, act } = useData();
  const [posting, setPosting] = useState(false);
  // The admin only sees the notices they posted. A teacher sees their own
  // posts plus the office's notices. A student sees office notices plus
  // posts for the courses they're enrolled in.
  const visible = announcements
    .filter((a) => a.courseId == null || courses.some((c) => c.id === a.courseId))
    .filter((a) => role === "admin" ? a.from === "admin"
      : role === "teacher" ? (a.from === "admin" || a.from === teacherId)
      : (a.courseId == null || scope.some((c) => c.id === a.courseId)))
    .filter((a) => courseFilter === "all" || (courseFilter === "iict" ? a.from === "admin" : a.courseId === courseFilter))
    .filter((a) => catFilter === "all" || a.category === catFilter)
    .sort((a, b) => (a.due && b.due ? a.due - b.due : a.postedHoursAgo - b.postedHoursAgo));

  const publish = async () => {
    if (!draft.title.trim()) return;
    setPosting(true);
    const ok = await act(() => api.announcements.create({
      ...(role === "admin" ? { audience: draft.audience } : { courseId: draft.courseId || null }), category: draft.category, title: draft.title.trim(), description: draft.description.trim(),
      due: draft.due ? new Date(draft.due) : null, file: draft.file,
    }), ["announcements"]);
    setPosting(false);
    if (!ok) return;
    setComposing(false);
    setDraft(blankDraft());
  };

  return (
    <div>
      <TopBar title="Announcements" subtitle={role === "admin" ? "Notices you've posted" : null} />

      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: SP.lg, flexWrap: "wrap" }}>
        {role !== "admin" && (
          <>
            <GhostButton active={courseFilter === "all"} onClick={() => setCourseFilter("all")}>All</GhostButton>
            <GhostButton active={courseFilter === "iict"} onClick={() => setCourseFilter("iict")}>{INSTITUTE.short} office</GhostButton>
            {scope.map((c) => <GhostButton key={c.id} active={courseFilter === c.id} onClick={() => setCourseFilter(c.id)}>{courseTag(c, role)}</GhostButton>)}
          </>
        )}
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} style={{ ...inputStyle, height: 32, padding: "0 8px", fontSize: 12, marginLeft: role === "admin" ? 0 : SP.sm }}>
          <option value="all">All types</option>
          <option value="notice">Notices</option>
          <option value="exam">Exams</option>
          <option value="results">Results</option>
          <option value="routine">Routine</option>
        </select>
        <div style={{ flex: 1 }} />
        {canPost && <PrimaryButton onClick={() => setComposing((v) => !v)}><Plus size={13} /> {role === "admin" ? "New notice" : "New post"}</PrimaryButton>}
      </div>

      {composing && (
        <Card style={{ marginBottom: SP.lg }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: SP.md, marginBottom: SP.md }}>
            {role === "admin" ? (
              <div style={{ display: "flex", gap: 6, alignItems: "center" }} role="radiogroup" aria-label="Who is it for">
                <span style={{ fontSize: 11.5, color: C.mute, marginRight: 2 }}>For</span>
                {AUDIENCES.map(([id, label]) => <GhostButton key={id} active={draft.audience === id} onClick={() => setDraft((d) => ({ ...d, audience: id }))}>{label}</GhostButton>)}
              </div>
            ) : (
              <select value={draft.courseId} onChange={(e) => setDraft((d) => ({ ...d, courseId: e.target.value }))} style={{ ...inputStyle, width: "100%" }}>
                {scope.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
              </select>
            )}
            <select value={draft.category} onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))} style={{ ...inputStyle, width: "100%" }}>
              <option value="notice">Notice</option>
              <option value="exam">Examination</option>
              <option value="results">Results</option>
            </select>
          </div>
          <input placeholder="Title" value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} style={{ ...inputStyle, width: "100%", marginBottom: SP.md }} />
          <textarea placeholder="Description" value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} rows={2} style={{ ...inputStyle, width: "100%", marginBottom: SP.md, resize: "vertical" }} />
          <div style={{ display: "flex", gap: SP.md, alignItems: "center", marginBottom: SP.lg, flexWrap: "wrap" }}>
            {draft.category === "exam" && (
              <input type="datetime-local" value={draft.due} onChange={(e) => setDraft((d) => ({ ...d, due: e.target.value }))} style={inputStyle} />
            )}
            <input ref={fileRef} type="file" style={{ display: "none" }} onChange={(e) => setDraft((d) => ({ ...d, file: e.target.files?.[0] || null }))} />
            <GhostButton onClick={() => fileRef.current?.click()}><Paperclip size={12} /> {draft.file?.name || "Attach file"}</GhostButton>
            {draft.file && <button onClick={() => setDraft((d) => ({ ...d, file: null }))} style={{ border: "none", background: "transparent", color: C.mute, cursor: "pointer", display: "flex" }}><X size={13} /></button>}
          </div>
          {role === "teacher" && <p style={{ fontSize: 11, color: C.mute, margin: `-${SP.sm}px 0 ${SP.md}px` }}>Assignments aren't posted here. Set them on the Assignments page.</p>}
          <PrimaryButton onClick={publish} disabled={posting || !draft.title.trim()}>{posting ? "Publishing…" : "Publish"}</PrimaryButton>
        </Card>
      )}

      <Card style={{ padding: "4px 24px" }}>
        {visible.length === 0 && <p style={{ fontSize: 12.5, color: C.mute, padding: "18px 0", margin: 0 }}>Nothing here yet.</p>}
        {visible.map((a, i) => {
          const course = courses.find((c) => c.id === a.courseId);
          const cat = CAT_COLOR[a.category];
          // Posts from the IICT office get their own look so students can tell
          // them apart from teacher posts at a glance.
          const official = a.from === "admin";
          const author = official ? `${INSTITUTE.short} office` : (a.authorName || teachers.find((t) => t.id === a.from)?.name || "Course teacher");
          return (
            <div key={a.id} style={{ display: "flex", alignItems: "flex-start", gap: SP.lg, padding: "18px 0", borderTop: i === 0 ? "none" : `0.5px solid ${C.border}` }}>
              {course ? <Avatar initials={course.initials} tint={course.tint} text={course.tintText} size={34} /> : <div style={{ width: 34, height: 34, borderRadius: "50%", background: C.greyTint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><GraduationCap size={16} color={C.greyText} /></div>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: SP.sm, flexWrap: "wrap" }}>
                  <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: C.ink }}>{a.title}</p>
                  {official && <Pill bg={C.purpleTint} text={C.purpleText}>{INSTITUTE.short} office</Pill>}
                </div>
                <p style={{ margin: "4px 0 0", fontSize: 12, color: C.body }}>{a.description}</p>
                <p style={{ margin: "6px 0 0", fontSize: 11.5, color: C.mute }}>
                  <span style={{ color: cat.text, fontWeight: 600 }}>{cat.label}</span> · {author} · {course ? course.code : AUDIENCE_LABEL[a.audience] || "Everybody"} · {a.postedHoursAgo === 0 ? "just now" : a.postedHoursAgo < 24 ? `${a.postedHoursAgo}h ago` : `${Math.floor(a.postedHoursAgo / 24)}d ago`}
                  {a.attachment && <> · {a.hasFile ? <button onClick={() => act(() => downloadFile(api.announcements.filePath(a.id), a.attachment), [])} style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer", color: C.purpleText, fontSize: 11.5, fontFamily: "inherit" }}><Paperclip size={10} style={{ verticalAlign: "middle" }} /> {a.attachment}</button> : <><Paperclip size={10} style={{ verticalAlign: "middle" }} /> {a.attachment}</>}</>}
                </p>
              </div>
              {a.due && <Pill bg={C.amberTint} text={C.amber}>due {a.due.toLocaleDateString(undefined, { day: "numeric", month: "short" })}</Pill>}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
