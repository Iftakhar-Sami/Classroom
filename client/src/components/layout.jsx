import React, { useState } from "react";
import { LayoutGrid, BookOpen, CalendarDays, Bell, ClipboardList, ClipboardCheck, AlarmClock, FileText, GraduationCap, Users, UserCog, KeyRound, CalendarRange, FileCheck2, LogOut } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { ChangePasswordForm } from "../auth/ChangePasswordPage";
import { Avatar, Modal } from "./ui";
import { INSTITUTE, TODAY_LABEL } from "../lib/constants";
import { initialsOf } from "../lib/helpers";
import { C, RADIUS, SP, labelCaps, sans, serif } from "../theme/tokens";

export const NAV_ITEMS = {
  admin: [
    { id: "home", label: "Overview", icon: LayoutGrid },
    { id: "batches", label: "Batches", icon: Users },
    { id: "teachers", label: "Teachers", icon: UserCog },
    { id: "manageCourses", label: "Courses", icon: BookOpen },
    { id: "routine", label: "Routine", icon: CalendarDays },
    { id: "results", label: "Final results", icon: FileCheck2 },
    { id: "semesters", label: "Semesters", icon: CalendarRange },
    { id: "announcements", label: "Announcements", icon: Bell },
  ],
  teacher: [
    { id: "home", label: "Home", icon: LayoutGrid },
    { id: "courses", label: "My courses", icon: BookOpen },
    { id: "routine", label: "Routine", icon: CalendarDays },
    { id: "announcements", label: "Announcements", icon: Bell },
    { id: "assignments", label: "Assignments", icon: FileText },
    { id: "grades", label: "Grades", icon: ClipboardList },
    { id: "attendance", label: "Attendance", icon: ClipboardCheck },
    { id: "deadlines", label: "Live Deadlines", icon: AlarmClock },
  ],
  student: [
    { id: "home", label: "Home", icon: LayoutGrid },
    { id: "courses", label: "Courses", icon: BookOpen },
    { id: "routine", label: "Routine", icon: CalendarDays },
    { id: "announcements", label: "Announcements", icon: Bell },
    { id: "assignments", label: "Assignments", icon: FileText },
    { id: "grades", label: "Grades", icon: ClipboardList },
    { id: "attendance", label: "Attendance", icon: ClipboardCheck },
    { id: "deadlines", label: "Live Deadlines", icon: AlarmClock },
  ],
};

/* Nav ids that should keep the sidebar item highlighted even when a
   sub-page (like a single course) is open. */
export const NAV_PARENT = { courseDetail: "courses" };

export const ROLE_LABEL = { admin: "IICT office", teacher: "Teacher", student: "Student" };

export function Sidebar({ view, setView, role, semester }) {
  const activeId = NAV_PARENT[view] || view;
  return (
    <aside style={{ width: 236, height: "100vh", position: "sticky", top: 0, background: C.sidebar, borderRight: `1px solid ${C.border}`, display: "flex", flexDirection: "column", padding: "22px 16px 18px", gap: SP.xl, flexShrink: 0, boxSizing: "border-box", overflowY: "auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 6px", minHeight: 36 }}>
        <div style={{ width: 30, height: 30, borderRadius: RADIUS.sm + 1, background: C.purple, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <GraduationCap size={16} color="#fff" strokeWidth={2} />
        </div>
        <div style={{ lineHeight: 1.2 }}>
          <div style={{ fontFamily: serif, fontSize: 14.5, color: C.ink }}>{INSTITUTE.app}</div>
          <div style={{ fontSize: 10, color: C.mute }}>Project 350</div>
        </div>
      </div>
      <nav style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <p style={{ ...labelCaps, margin: "0 10px 8px", fontSize: 9.5 }}>{role === "admin" ? "Administration" : "Menu"}</p>
        {NAV_ITEMS[role].map((it) => {
          const Icon = it.icon; const active = activeId === it.id;
          return (
            <button key={it.id} onClick={() => setView(it.id)} style={{ display: "flex", alignItems: "center", gap: 11, padding: "10px 12px", borderRadius: RADIUS.sm + 2, background: active ? C.purpleTint : "transparent", border: "none", cursor: "pointer", color: active ? C.purple : C.mute, fontFamily: sans, textAlign: "left" }}>
              <Icon size={16} strokeWidth={2} />
              <span style={{ fontSize: 13, fontWeight: active ? 600 : 500, color: active ? C.purple : C.body }}>{it.label}</span>
            </button>
          );
        })}
      </nav>
      <AccountMenu />
    </aside>
  );
}

/* Slim bar across the top of the content: today, the active semester and
   who is signed in. Stays put while the page scrolls. */
export function HeaderBar({ semester }) {
  const { user } = useAuth();
  return (
    <header style={{ position: "sticky", top: 0, zIndex: 5, height: 60, flexShrink: 0, display: "flex", alignItems: "center", gap: SP.md, padding: "0 40px", background: "rgba(243,241,236,0.92)", backdropFilter: "blur(6px)", borderBottom: `1px solid ${C.border}`, boxSizing: "border-box" }}>
      <span style={{ fontSize: 12.5, color: C.body }}>{TODAY_LABEL}</span>
      {semester && <span style={{ fontSize: 11, color: C.purpleText, fontWeight: 600, background: C.purpleTint, borderRadius: 20, padding: "4px 10px" }}>{semester.name}</span>}
      <div style={{ flex: 1 }} />
      <div style={{ display: "flex", alignItems: "center", gap: SP.sm }}>
        <div style={{ textAlign: "right", lineHeight: 1.25 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: C.ink }}>{user.name}</div>
          <div style={{ fontSize: 10.5, color: C.mute }}>{ROLE_LABEL[user.role]}</div>
        </div>
        <Avatar initials={initialsOf(user.name)} tint={C.purple} text="#fff" size={34} />
      </div>
    </header>
  );
}

export function TopBar({ title, subtitle, right }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: SP.xl, flexWrap: "wrap", gap: SP.md }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 26, color: C.ink, fontWeight: 400, fontFamily: serif, lineHeight: 1.25 }}>{title}</h1>
        {subtitle && <p style={{ margin: "6px 0 0", fontSize: 12.5, color: C.mute }}>{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

/* Bottom of the sidebar: who is signed in, change password, sign out. */
function AccountMenu() {
  const { signOut } = useAuth();
  const [changing, setChanging] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 2, borderTop: `1px solid ${C.border}`, paddingTop: SP.md }}>
      <button onClick={() => { setDone(false); setChanging(true); }} style={accountBtn}><KeyRound size={15} /> Change password</button>
      <button onClick={signOut} style={accountBtn}><LogOut size={15} /> Sign out</button>
      {changing && (
        <Modal title="Change password" onClose={() => setChanging(false)} width={400}>
          {done ? <p style={{ margin: 0, fontSize: 12.5, color: C.green }}>Your password was changed.</p> : <ChangePasswordForm onDone={() => setDone(true)} />}
        </Modal>
      )}
    </div>
  );
}
const accountBtn = { display: "flex", alignItems: "center", gap: 11, padding: "9px 12px", border: "none", borderRadius: RADIUS.sm + 2, background: "transparent", color: C.body, fontSize: 12.5, fontWeight: 500, cursor: "pointer", fontFamily: sans, textAlign: "left" };
