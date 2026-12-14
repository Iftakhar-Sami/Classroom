import React from "react";
import { ShieldAlert } from "lucide-react";
import { api } from "../../api";
import { Card, Pill } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { C, SP, inputStyle, tdStyle, thStyle } from "../../theme/tokens";

/* Course-wise teacher assignment for the running semester, batch by batch.
   A teacher clash (two of their classes at the same time) shows next to
   the course so the office can move a class or pick someone else. */
export function TeacherAssignment({ routine, courses, teachers }) {
  const { act } = useData();
  const active = teachers.filter((t) => t.status === "active");
  const assign = (c, value) => act(() => api.courses.setTeacher(c.id, value ? Number(value) : null), ["courses", "routine", "teachers", "semesters"]);
  const load = (id) => courses.filter((c) => c.teacherId === id).reduce((s, c) => s + c.credits, 0);
  const missing = courses.filter((c) => !c.teacherId && c.kind !== "internship").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SP.lg }}>
      <p style={{ margin: 0, fontSize: 12, color: missing ? C.amber : C.green }}>{missing ? `${missing} ${missing === 1 ? "course still needs" : "courses still need"} a teacher.` : "Every course has a teacher."} Changes reach teachers when you publish the routine.</p>
      {routine.batches.map((b) => {
        const list = courses.filter((c) => c.batchId === b.id);
        return (
          <Card key={b.id} style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "14px 18px", display: "flex", alignItems: "center", gap: SP.sm, borderBottom: `0.5px solid ${C.border}` }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: C.ink }}>{b.name}</span>
              <Pill bg={C.purpleTint} text={C.purpleText}>{b.levelLabel}</Pill>
              <span style={{ fontSize: 11.5, color: C.mute, marginLeft: "auto" }}>{list.filter((c) => c.teacherId).length} of {list.length} assigned</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead><tr><th style={thStyle}>Course</th><th style={thStyle}>Credits</th><th style={thStyle}>Classes / week</th><th style={{ ...thStyle, width: 300 }}>Teacher</th></tr></thead>
              <tbody>
                {list.map((c) => {
                  const sessions = routine.sessions.filter((s) => s.courseId === c.id);
                  const teacherClash = sessions.find((s) => s.clash && /same teacher/.test(s.clash));
                  return (
                    <tr key={c.id}>
                      <td style={tdStyle}><b>{c.code}</b> <span style={{ color: C.body }}>{c.title}</span></td>
                      <td style={{ ...tdStyle, color: C.body }}>{c.credits}</td>
                      <td style={{ ...tdStyle, color: C.body }}>{c.kind === "internship" ? "Internship" : sessions.length}</td>
                      <td style={tdStyle}>
                        <select value={c.teacherId || ""} onChange={(e) => assign(c, e.target.value)} style={{ ...inputStyle, width: "100%", borderColor: c.teacherId ? C.border : C.pink }}>
                          <option value="">Not assigned</option>
                          {active.map((t) => <option key={t.id} value={t.id}>{t.name} · {load(t.id)} cr</option>)}
                          {c.teacherId && !active.some((t) => t.id === c.teacherId) && <option value={c.teacherId}>{c.teacherName} (suspended)</option>}
                        </select>
                        {teacherClash && <p style={{ margin: "6px 0 0", fontSize: 11, color: C.red, display: "flex", gap: 4, alignItems: "center" }} title={teacherClash.clash}><ShieldAlert size={12} /> Clashes with another class of this teacher</p>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        );
      })}
    </div>
  );
}
