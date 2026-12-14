import React, { useState } from "react";
import { TopBar } from "../../components/layout";
import { Avatar, SearchInput } from "../../components/ui";
import { scopeCourses } from "../../lib/helpers";
import { C, RADIUS, SP, sans } from "../../theme/tokens";
import { JoinCourseCard } from "./JoinCourseCard";

export function CoursesView({ role, teacherId, courses, openCourse, semester }) {
  const [search, setSearch] = useState("");

  const scope = scopeCourses(courses, role, teacherId);
  const filtered = scope.filter((c) => (c.code + " " + c.title).toLowerCase().includes(search.toLowerCase()));
  const waiting = role === "teacher" ? scope.reduce((n, c) => n + (c.pendingRequests || 0), 0) : 0;

  return (
    <div>
      <TopBar title={role === "teacher" ? "My courses" : "Courses"} subtitle={null} />

      {role === "student" && <div style={{ marginBottom: SP.xxl }}><JoinCourseCard semester={semester} /></div>}
      {waiting > 0 && <div style={{ padding: "10px 14px", borderRadius: RADIUS.sm + 2, background: C.amberTint, color: C.amber, fontSize: 12.5, marginBottom: SP.lg }}>{waiting} {waiting === 1 ? "student is" : "students are"} waiting for you to approve their join request. Open the course to decide.</div>}

      <div style={{ display: "flex", gap: SP.md, marginBottom: SP.xl, alignItems: "center" }}>
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder={role === "teacher" ? "Search my courses" : "Search my courses"} style={{ flex: "0 1 320px" }} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: SP.lg, alignItems: "start" }}>
        {filtered.map((c) => {
          const published = c.contents.filter((x) => x.published);
          return (
            <button key={c.id} onClick={() => openCourse(c.id)} style={{ all: "unset", cursor: "pointer", border: `0.5px solid ${C.border}`, borderRadius: RADIUS.xl, background: C.card, padding: "20px 22px", fontFamily: sans, display: "flex", flexDirection: "column", gap: SP.sm, boxSizing: "border-box" }}>
              <Avatar initials={c.initials} tint={c.tint} text={c.tintText} size={36} />
              <div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: C.ink }}>{c.code}</p>
                <p style={{ margin: "2px 0 0", fontSize: 12.5, color: C.body }}>{c.title}</p>
              </div>
              <p style={{ margin: 0, fontSize: 11, color: C.mute }}>{c.batch} · {c.levelLabel} · {c.studentCount} students · {published.length} published items</p>
              {role === "teacher" && c.pendingRequests > 0 && <span style={{ alignSelf: "flex-start", fontSize: 10.5, fontWeight: 600, color: C.amber, background: C.amberTint, padding: "3px 9px", borderRadius: 20 }}>{c.pendingRequests} join {c.pendingRequests === 1 ? "request" : "requests"}</span>}
            </button>
          );
        })}
        {filtered.length === 0 && <p style={{ fontSize: 12.5, color: C.mute }}>{scope.length === 0 ? (role === "teacher" ? "No courses assigned to you yet. The IICT office assigns courses to teachers." : "You haven't joined any courses yet. Search for one above.") : "No courses match your search."}</p>}
      </div>

    </div>
  );
}
