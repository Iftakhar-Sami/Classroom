import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { onWaking } from "./api/client";
import { LoginPage } from "./auth/LoginPage";
import { ActivatePage } from "./auth/ActivatePage";
import { ChangePasswordPage } from "./auth/ChangePasswordPage";
import { HeaderBar, NAV_ITEMS, Sidebar } from "./components/layout";
import { DataProvider, useData } from "./data/DataContext";
import { scopeCourses } from "./lib/helpers";
import { C, RADIUS, SP, sans } from "./theme/tokens";
import { AdminHomeView } from "./features/admin/AdminHomeView";
import { AnnouncementsView } from "./features/announcements/AnnouncementsView";
import { AssignmentsView } from "./features/assignments/AssignmentsView";
import { AttendanceView } from "./features/attendance/AttendanceView";
import { CourseDetailView } from "./features/courses/CourseDetailView";
import { CoursesView } from "./features/courses/CoursesView";
import { LiveDeadlinesView } from "./features/deadlines/LiveDeadlinesView";
import { GradesView } from "./features/grades/GradesView";
import { HomeView } from "./features/home/HomeView";
import { RoutineView } from "./features/routine/RoutineView";
import { ManageCoursesView } from "./features/admin/courses/ManageCoursesView";
import { ResultsView } from "./features/admin/results/ResultsView";
import { BatchesView } from "./features/admin/batches/BatchesView";
import { SemestersView } from "./features/admin/semesters/SemestersView";
import { TeachersView } from "./features/admin/teachers/TeachersView";

/* The page lives in the URL hash (#/grades, #/course/12) so a refresh
   keeps you where you were. */
function useHashView() {
  const parse = () => {
    const [view = "home", id] = window.location.hash.replace(/^#\/?/, "").split("/");
    return { view: view || "home", id: id ? Number(id) : null };
  };
  const [loc, setLoc] = useState(parse);
  useEffect(() => {
    const onHash = () => setLoc(parse());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = (view, id) => { window.location.hash = id ? `/${view}/${id}` : `/${view}`; };
  return [loc, go];
}

function ErrorBanner() {
  const { error, setError } = useData();
  if (!error) return null;
  return (
    <div role="alert" style={{ display: "flex", alignItems: "center", gap: SP.sm, padding: "10px 14px", borderRadius: RADIUS.md, background: C.redTint, color: C.red, fontSize: 12.5, marginBottom: SP.lg }}>
      <span style={{ flex: 1 }}>{error}</span>
      <button onClick={() => setError("")} aria-label="Dismiss" style={{ border: "none", background: "transparent", color: C.red, cursor: "pointer", display: "flex" }}><X size={14} /></button>
    </div>
  );
}

function Shell() {
  const { user } = useAuth();
  const data = useData();
  const [{ view: rawView, id: routeId }, go] = useHashView();
  const role = user.role;
  const teacherId = role === "teacher" ? user.id : null;
  const allowed = NAV_ITEMS[role].some((n) => n.id === rawView) || (rawView === "courseDetail" && role !== "admin");
  const view = allowed ? rawView : "home";
  const setView = (v) => go(v);

  const { courses: allCourses, semesters } = data;
  const semester = semesters.find((s) => s.status === "active");
  // Day-to-day pages work on the running semester. Grades, attendance and
  // assignments also offer earlier semesters, which teachers can still edit.
  const currentCourses = allCourses.filter((c) => c.semesterId === semester?.id);

  if (!data.loaded) return <div style={{ padding: 40, fontFamily: sans, color: C.mute, fontSize: 13 }}>Loading…</div>;

  const props = { ...data, role, teacherId, courses: currentCourses, allCourses, semester, setView, me: user, routeId, openItem: (id) => go(view, id) };
  const openCourse = (id) => go("courseDetail", id);

  let content;
  if (role === "admin") {
    switch (view) {
      case "batches": content = <BatchesView {...props} />; break;
      case "teachers": content = <TeachersView {...props} />; break;
      case "results": content = <ResultsView {...props} />; break;
      case "semesters": content = <SemestersView {...props} />; break;
      case "manageCourses": content = <ManageCoursesView {...props} />; break;
      case "routine": content = <RoutineView {...props} />; break;
      case "announcements": content = <AnnouncementsView {...props} />; break;
      default: content = <AdminHomeView {...props} />;
    }
  } else {
    const detailCourse = currentCourses.find((c) => c.id === routeId);
    const inScope = detailCourse && scopeCourses(currentCourses, role, teacherId).some((c) => c.id === detailCourse.id);
    switch (view) {
      case "courses": content = <CoursesView {...props} openCourse={openCourse} />; break;
      case "courseDetail":
        content = inScope ? <CourseDetailView role={role} course={detailCourse} goBack={() => setView("courses")} /> : <CoursesView {...props} openCourse={openCourse} />;
        break;
      case "routine": content = <RoutineView {...props} />; break;
      case "announcements": content = <AnnouncementsView {...props} />; break;
      case "assignments": content = <AssignmentsView {...props} />; break;
      case "grades": content = <GradesView {...props} />; break;
      case "attendance": content = <AttendanceView {...props} />; break;
      case "deadlines": content = <LiveDeadlinesView {...props} />; break;
      default: content = <HomeView {...props} />;
    }
  }

  return (
    <div style={{ height: "100vh", display: "flex", background: C.page, fontFamily: sans, overflow: "hidden" }}>
      <Sidebar view={view} setView={setView} role={role} semester={semester} />
      <main style={{ flex: 1, minWidth: 0, height: "100vh", overflowY: "auto", display: "flex", flexDirection: "column" }}>
        <HeaderBar semester={semester} />
        <div key={view + (routeId || "")} style={{ width: "100%", maxWidth: 1440, padding: "32px 40px 56px", boxSizing: "border-box" }}>
          <ErrorBanner />
          {content}
        </div>
      </main>
    </div>
  );
}

function Gate() {
  const { user, loading } = useAuth();
  const [screen, setScreen] = useState("login");
  if (loading) return null;
  if (!user) return screen === "login" ? <LoginPage onActivate={() => setScreen("activate")} /> : <ActivatePage onBack={() => setScreen("login")} />;
  if (user.mustChangePassword) return <ChangePasswordPage />;
  return <DataProvider key={user.id}><Shell /></DataProvider>;
}

/* Shown while requests wait for a sleeping or starting server. */
function WakingNotice() {
  const [waking, setWaking] = React.useState(false);
  React.useEffect(() => onWaking(setWaking), []);
  if (!waking) return null;
  return (
    <div role="status" style={{ position: "fixed", left: "50%", bottom: 20, transform: "translateX(-50%)", zIndex: 1000, background: C.ink, color: "#fff", padding: "10px 16px", borderRadius: RADIUS.md, fontSize: 12.5, fontFamily: sans, boxShadow: "0 6px 24px rgba(0,0,0,0.18)" }}>
      The server is waking up. This can take up to a minute…
    </div>
  );
}

export default function App() {
  return <AuthProvider><Gate /><WakingNotice /></AuthProvider>;
}
