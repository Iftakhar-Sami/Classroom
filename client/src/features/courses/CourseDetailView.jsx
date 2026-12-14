import React, { useState } from "react";
import { Plus, Check, X, UserPlus } from "lucide-react";
import { api } from "../../api";
import { TopBar } from "../../components/layout";
import { BackLink, Card, GhostButton, IconButton, Pill, PrimaryButton, SectionTitle } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { to12h } from "../../lib/helpers";
import { C, SP, labelCaps } from "../../theme/tokens";
import { AddContentModal, ContentRow, ViewContentModal } from "./ContentParts";

/* Course detail now opens as its own full page (reached from the course
   card) instead of a modal. Actions within it — editing the roster, adding
   a piece of content — use small, focused popups. */
export function CourseDetailView({ role, course, goBack }) {
  const { teachers, act, joinRequests } = useData();
  const requests = role === "teacher" ? joinRequests.filter((r) => r.courseId === course.id && r.status === "pending") : [];
  const decide = (r, approve) => act(() => api.enrollments.decide(r.id, approve), ["joinRequests", "courses", "grades", "attendance", "routine"]);
  const instructor = teachers.find((t) => t.id === course.teacherId);
  const [addingContent, setAddingContent] = useState(false);
  const [selected, setSelected] = useState([]);
  const [viewingContent, setViewingContent] = useState(null);

  const togglePublish = (id) => {
    const item = course.contents.find((c) => c.id === id);
    act(() => api.courses.setContentPublished(id, !item.published), ["courses"]);
  };
  const publishSelected = async () => {
    await act(() => api.courses.publishContents(course.id, selected), ["courses"]);
    setSelected([]);
  };
  const toggleSelect = (id) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);
  const addContent = (item) => act(() => api.courses.addContent(course.id, item), ["courses"]);

  const unpublished = course.contents.filter((c) => !c.published);
  const published = course.contents.filter((c) => c.published);

  return (
    <div>
      <BackLink onClick={goBack}>Back to courses</BackLink>
      <TopBar
        title={`${course.code} — ${course.title}`}
        subtitle={null}
      />

      <Card style={{ marginBottom: SP.xl, display: "flex", gap: SP.xl, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ flex: "0 1 200px" }}>
          <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>Instructor</p>
          <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: C.ink }}>{instructor ? instructor.name : "Not assigned yet"}</p>
          {instructor && <p style={{ margin: "2px 0 0", fontSize: 11.5, color: C.mute }}>{instructor.designation}</p>}
          <p style={{ margin: "8px 0 0", fontSize: 11.5, color: C.mute }}>{course.batch} · {course.credits} credits</p>
        </div>
        <div style={{ flex: "1 1 220px" }}>
          <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>Schedule</p>
          {course.sessions.length === 0 && <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>No sessions scheduled yet.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {course.sessions.map((s) => (
              <div key={s.id} style={{ display: "flex", alignItems: "baseline", gap: 8, fontSize: 12.5 }}>
                <span style={{ fontWeight: 600, color: s.cancelled ? C.red : C.ink, width: 40, flexShrink: 0 }}>{s.day}</span>
                <span style={{ color: s.cancelled ? C.red : C.body, textDecoration: s.cancelled ? "line-through" : "none" }}>{to12h(s.start)} – {to12h(s.end)}</span>
                <span style={{ color: C.mute }}>{s.room}</span>
                {s.cancelled && <span style={{ fontSize: 10.5, color: C.red, fontWeight: 600 }}>cancelled</span>}
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: SP.sm, alignItems: "flex-start" }}>
          {role === "teacher" && (
            <div>
              <p style={{ ...labelCaps, margin: `0 0 4px` }}>Students</p>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: C.ink }}>{course.studentCount} joined</p>
            </div>
          )}
        </div>
      </Card>

      {role === "teacher" && (
        <Card style={{ marginBottom: SP.xl }}>
          <SectionTitle right={requests.length > 0 && <Pill bg={C.amberTint} text={C.amber}>{requests.length} waiting</Pill>}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><UserPlus size={14} /> Join requests</span></SectionTitle>
          {requests.length === 0 && <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>No students waiting to join. Students find this course by its title and ask to join; you decide here.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: SP.sm }}>
            {requests.map((r) => (
              <div key={r.id} style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontSize: 12.5, color: C.ink }}><b>{r.name}</b> ({r.reg})</p>
                  <p style={{ margin: "2px 0 0", fontSize: 11, color: C.mute }}>{r.studentBatch ? (r.studentBatch === course.batch ? `${r.studentBatch}, this course's batch` : `From ${r.studentBatch}; this course is for ${course.batch}`) : "Not in any batch yet (approving adds them to this course's batch)"} · {r.at}</p>
                </div>
                <IconButton icon={Check} title="Approve" color={C.green} onClick={() => decide(r, true)} />
                <IconButton icon={X} title="Decline" color={C.red} onClick={() => decide(r, false)} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <SectionTitle right={role === "teacher" && <GhostButton onClick={() => setAddingContent(true)}><Plus size={12} /> Add content</GhostButton>}>
        Contents
      </SectionTitle>

      {role === "teacher" && (
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: `0 0 ${SP.sm}px`, gap: SP.sm, flexWrap: "wrap" }}>
            <span style={labelCaps}>Unpublished</span>
            {selected.length > 0 && <PrimaryButton onClick={publishSelected} style={{ height: 28, fontSize: 11.5 }}>Publish selected ({selected.length})</PrimaryButton>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: SP.sm, marginBottom: SP.xl }}>
            {unpublished.length === 0 && <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>Nothing unpublished.</p>}
            {unpublished.map((c) => (
              <ContentRow
                key={c.id} c={c} selectable checked={selected.includes(c.id)} onToggleSelect={() => toggleSelect(c.id)}
                onView={() => setViewingContent(c)}
                action={<GhostButton onClick={() => togglePublish(c.id)} style={{ height: 28, fontSize: 11.5 }}>Publish</GhostButton>}
              />
            ))}
          </div>
        </>
      )}

      <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>Published</p>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.sm }}>
        {published.length === 0 && <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>Nothing published yet.</p>}
        {published.map((c) => (
          <ContentRow
            key={c.id} c={c}
            onView={() => setViewingContent(c)}
            action={role === "teacher" ? <GhostButton onClick={() => togglePublish(c.id)} style={{ height: 28, fontSize: 11.5 }}>Unpublish</GhostButton> : <Pill bg={C.greenTint} text={C.green}>Available</Pill>}
          />
        ))}
      </div>

      {addingContent && <AddContentModal onClose={() => setAddingContent(false)} onAdd={addContent} />}
      {viewingContent && <ViewContentModal content={viewingContent} onClose={() => setViewingContent(null)} />}
    </div>
  );
}
