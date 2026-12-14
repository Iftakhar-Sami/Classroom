import React, { useState } from "react";
import { Plus } from "lucide-react";
import { api } from "../../api";
import { TopBar } from "../../components/layout";
import { GhostButton, PrimaryButton, SemesterPicker, defaultSemesterId } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { courseTag, scopeCourses } from "../../lib/helpers";
import { C, SP, labelCaps } from "../../theme/tokens";
import { AssignmentModal, AssignmentRow } from "./AssignmentParts";
import { AssignmentStudentDetail } from "./AssignmentStudentDetail";
import { AssignmentTeacherDetail } from "./AssignmentTeacherDetail";

export function AssignmentsView({ role, teacherId, allCourses: courses, semesters, assignments, submissions, me }) {
  const { act: run } = useData();
  const myReg = me.reg;
  const mine = scopeCourses(courses, role, teacherId).filter((c) => c.kind !== "internship");
  const [semId, setSemId] = useState(() => defaultSemesterId(semesters, mine));
  const scope = mine.filter((c) => c.semesterId === semId);
  const [courseFilter, setCourseFilter] = useState("all");
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState(null);
  const scopeIds = scope.map((c) => c.id);
  const list = assignments
    .filter((a) => scopeIds.includes(a.courseId))
    .filter((a) => courseFilter === "all" || a.courseId === courseFilter)
    .sort((a, b) => a.due - b.due);
  const activeOf = (c) => c.students.filter((s) => s.status === "active");

  const create = (data) => run(() => api.assignments.create(data), ["assignments"]);

  const openA = assignments.find((a) => a.id === openId);
  if (openA) {
    const course = courses.find((c) => c.id === openA.courseId);
    return role === "teacher"
      ? <AssignmentTeacherDetail a={openA} course={course} subs={submissions[openA.id] || {}} goBack={() => setOpenId(null)} activeStudents={activeOf(course)} />
      : <AssignmentStudentDetail a={openA} course={course} sub={(submissions[openA.id] || {})[myReg]} goBack={() => setOpenId(null)} />;
  }

  return (
    <div>
      <TopBar title="Assignments" subtitle={null} />
      <SemesterPicker semesters={semesters} courses={mine} value={semId} onChange={(id) => { setSemId(id); setCourseFilter("all"); }} />
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: SP.xl }}>
        <span style={{ ...labelCaps, marginRight: 2 }}>Course</span>
        <GhostButton active={courseFilter === "all"} onClick={() => setCourseFilter("all")}>All</GhostButton>
        {scope.map((c) => <GhostButton key={c.id} active={courseFilter === c.id} onClick={() => setCourseFilter(c.id)}>{courseTag(c, role)}</GhostButton>)}
        {role === "teacher" && scope.length > 0 && <PrimaryButton onClick={() => setCreating(true)} style={{ marginLeft: "auto" }}><Plus size={13} /> New assignment</PrimaryButton>}
      </div>
      {list.length === 0 && <p style={{ fontSize: 12.5, color: C.mute }}>{scope.length === 0 ? (role === "teacher" ? "No courses assigned to you in this semester." : "You aren't enrolled in any courses in this semester.") : "No assignments yet."}</p>}
      {list.map((a) => {
        const course = courses.find((c) => c.id === a.courseId);
        const subs = submissions[a.id] || {};
        const act = activeOf(course);
        return <AssignmentRow key={a.id} a={a} course={course} role={role} sub={subs[myReg]} stats={{ submitted: act.filter((s) => subs[s.reg]).length, total: act.length }} onOpen={() => setOpenId(a.id)} />;
      })}
      {creating && <AssignmentModal courses={scope} onClose={() => setCreating(false)} onCreate={create} />}
    </div>
  );
}
