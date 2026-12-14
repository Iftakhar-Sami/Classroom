import React, { useState, useEffect } from "react";
import { Plus, Check, X, Download, ShieldAlert, Lock, History } from "lucide-react";
import { api } from "../../api";
import { TopBar } from "../../components/layout";
import { AttendanceToggle, Card, GhostButton, SearchInput, SectionTitle, SemesterPicker, defaultSemesterId } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { ATTENDANCE_SCALE_TEXT, attendanceMark10, attendancePct, notEligible } from "../../lib/attendance";
import { INSTITUTE, isLocked } from "../../lib/constants";
import { courseTag, downloadCSV, scopeCourses, studentLabel } from "../../lib/helpers";
import { C, RADIUS, SP, inputStyle, tdStyle, thStyle } from "../../theme/tokens";

export function AttendanceView({ role, teacherId, allCourses, attendanceData, grades, semesters, me }) {
  const { actOne, patchOne } = useData();
  const mine = scopeCourses(allCourses, role, teacherId).filter((c) => c.kind !== "internship");
  const [semId, setSemId] = useState(() => defaultSemesterId(semesters, mine));
  const sem = semesters.find((s) => s.id === semId);
  const earlier = sem && sem.status !== "active";
  const scope = mine.filter((c) => c.semesterId === semId);
  const [search, setSearch] = useState("");
  const filtered = scope.filter((c) => (c.code + " " + c.title).toLowerCase().includes(search.toLowerCase()));
  const [courseId, setCourseId] = useState(scope[0]?.id);
  useEffect(() => { if (!filtered.some((c) => c.id === courseId)) setCourseId(filtered[0]?.id); }, [search, semId]); // eslint-disable-line
  const course = allCourses.find((c) => c.id === courseId);
  const [date, setDate] = useState("");
  const at = course && attendanceData[course.id];
  // Attendance is part of the final report, so it locks once the report is sent.
  const locked = course && isLocked(grades[course.id]);
  const canEdit = role === "teacher" && !locked;

  const activeStudents = course ? course.students.filter((s) => s.status === "active") : [];
  const rowsFor = role === "teacher" ? activeStudents : activeStudents.filter((s) => s.reg === me.reg);

  const getMark = (reg, idx) => (at.log[reg] || [])[idx] || false;
  // The tick flips at once; the server's copy of the sheet then replaces it.
  const toggleMark = (reg, idx) => {
    const present = !getMark(reg, idx);
    patchOne("attendance", course.id, (sheet) => ({ ...sheet, log: { ...sheet.log, [reg]: sheet.dateIds.map((_, i) => (i === idx ? present : !!(sheet.log[reg] || [])[i])) } }));
    return actOne(() => api.attendance.mark(course.id, at.dateIds[idx], reg, present), "attendance", course.id);
  };
  // Adds a class date to the sheet: today by default, or a picked date
  // (for catching up, including earlier semesters). Duplicates are refused.
  const addDate = () => {
    const d = new Date();
    const iso = date || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    actOne(() => api.attendance.addDate(course.id, iso), "attendance", course.id).then(() => setDate(""));
  };
  const pctNum = (reg) => attendancePct(course.id, reg, attendanceData);
  const pct = (reg) => { const v = pctNum(reg); return v == null ? "—" : v + "%"; };
  // Teachers deal with the 50% rule when they publish grades, so the flag
  // here is shown only to the student.
  const flag = (reg) => role === "student" && notEligible(pctNum(reg));
  const atRisk = course && at && role === "student" ? rowsFor.filter((s) => notEligible(pctNum(s.reg))) : [];
  const exportCSV = () => {
    const headers = ["Registration No", "Name", ...at.dates, "Percentage", "Attendance mark (10)", "Exam eligibility"];
    const rows = rowsFor.map((s) => [s.reg, s.name, ...at.dates.map((_, i) => getMark(s.reg, i) ? "Present" : "Absent"), pct(s.reg), attendanceMark10(pctNum(s.reg)), notEligible(pctNum(s.reg)) ? "Not eligible" : "Eligible"]);
    downloadCSV(`${course.code.replace(/\s/g, "")}-attendance.csv`, headers, rows);
  };

  return (
    <div>
      <TopBar title="Attendance" subtitle={null} />
      <SemesterPicker semesters={semesters} courses={mine} value={semId} onChange={setSemId} />
      <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by course code or title" style={{ maxWidth: 320, marginBottom: SP.lg }} />
      <div style={{ display: "flex", gap: SP.sm, marginBottom: SP.xl, flexWrap: "wrap" }}>
        {filtered.map((c) => <GhostButton key={c.id} active={courseId === c.id} onClick={() => setCourseId(c.id)}>{courseTag(c, role)}</GhostButton>)}
      </div>
      {role === "teacher" && earlier && (
        <div style={{ padding: "10px 14px", borderRadius: RADIUS.sm + 2, background: C.purpleTint, color: C.purpleText, fontSize: 12, marginBottom: SP.lg, display: "flex", gap: SP.sm, alignItems: "center" }}>
          <History size={14} /> {sem.name} has ended. You can still correct this sheet; if its report was sent, reopen it from Grades first.
        </div>
      )}

      {scope.length === 0 && <p style={{ fontSize: 12.5, color: C.mute }}>{role === "teacher" ? "No courses assigned to you in this semester." : "You aren't enrolled in any courses in this semester."}</p>}
      {course && at && (
        <Card>
          <SectionTitle right={
            <div style={{ display: "flex", gap: SP.sm }}>
              {canEdit && <input type="date" value={date} onChange={(e) => setDate(e.target.value)} title="Leave empty for today" style={{ ...inputStyle, height: 32, padding: "0 8px", fontSize: 12 }} />}
              {canEdit && <GhostButton onClick={addDate}><Plus size={12} /> {date ? "Add date" : "Add today"}</GhostButton>}
              {role === "teacher" && <GhostButton onClick={exportCSV}><Download size={12} /> CSV</GhostButton>}
            </div>
          }>
            Attendance — {courseTag(course, role)}
          </SectionTitle>
          {atRisk.length > 0 && (
            <div style={{ padding: "10px 14px", borderRadius: RADIUS.sm + 2, background: C.redTint, color: C.red, fontSize: 12.5, marginBottom: SP.md, display: "flex", gap: SP.sm, alignItems: "flex-start" }}>
              <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{role === "teacher"
                ? <><b>{atRisk.length} {atRisk.length === 1 ? "student is" : "students are"} below 50%</b> and not eligible to sit the exam: {atRisk.map((s) => `${s.name} (${pct(s.reg)})`).join(", ")}.</>
                : <><b>Your attendance is {pct(atRisk[0].reg)}.</b> Below 50% you are not eligible to sit the exam for this course. Talk to your teacher.</>}</span>
            </div>
          )}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th style={thStyle}>Student</th>
                  {at.dates.map((d) => <th key={d} style={thStyle}>{d}</th>)}
                  <th style={thStyle}>%</th>
                  <th style={{ ...thStyle, cursor: "help" }} title={ATTENDANCE_SCALE_TEXT}>Mark (10) ⓘ</th>
                </tr>
              </thead>
              <tbody>
                {rowsFor.map((s) => (
                  <tr key={s.reg} style={flag(s.reg) ? { background: C.redTint } : undefined}>
                    <td style={tdStyle}>{studentLabel(s)}</td>
                    {at.dates.map((d, i) => (
                      <td key={d} style={{ ...tdStyle, textAlign: "center" }}>
                        {canEdit ? (
                          <AttendanceToggle checked={getMark(s.reg, i)} onClick={() => toggleMark(s.reg, i)} />
                        ) : (
                          getMark(s.reg, i) ? <Check size={13} color={C.green} /> : <X size={13} color={C.mute} />
                        )}
                      </td>
                    ))}
                    <td style={{ ...tdStyle, fontWeight: 600, color: flag(s.reg) ? C.red : C.ink, whiteSpace: "nowrap" }}>{pct(s.reg)}</td>
                    <td style={{ ...tdStyle, fontWeight: 600 }}>{flag(s.reg) ? <span style={{ color: C.red }}>No exam</span> : attendanceMark10(pctNum(s.reg))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {role === "teacher" && locked && <p style={{ marginTop: SP.md, fontSize: 11.5, color: C.purpleText, display: "flex", alignItems: "center", gap: 6 }}><Lock size={12} /> Locked: the final report with this attendance was sent to the {INSTITUTE.short} office. Reopen it from Grades to make changes.</p>}
        </Card>
      )}
    </div>
  );
}
