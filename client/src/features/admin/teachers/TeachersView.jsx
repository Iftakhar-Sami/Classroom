import React, { useState } from "react";
import { Pencil, Trash2, UserPlus, KeyRound, UserX, UserCheck } from "lucide-react";
import { api } from "../../../api";
import { TopBar } from "../../../components/layout";
import { ActionMenu, Avatar, Card, ConfirmModal, Modal, Pill, PrimaryButton, SearchInput } from "../../../components/ui";
import { useData } from "../../../data/DataContext";
import { DESIGNATIONS } from "../../../lib/constants";
import { initialsOf } from "../../../lib/helpers";
import { C, RADIUS, SP, inputStyle, labelCaps, labelStyle } from "../../../theme/tokens";

export function TeacherModal({ initial, existingEmails, onClose, onSave }) {
  const [name, setName] = useState(initial?.name || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [designation, setDesignation] = useState(initial?.designation || "Lecturer");
  const [busy, setBusy] = useState(false);
  const emailTaken = existingEmails.filter((e) => e !== initial?.email).includes(email.trim().toLowerCase());
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const valid = name.trim() && emailOk && !emailTaken && !busy;
  return (
    <Modal title={initial ? "Edit teacher account" : "Open a teacher account"} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div>
          <label style={labelStyle}>Full name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dr. Farzana Akter" style={{ ...inputStyle, width: "100%" }} />
        </div>
        <div>
          <label style={labelStyle}>Institute email (used to sign in)</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@iict.edu" style={{ ...inputStyle, width: "100%" }} />
          {emailTaken && <p style={{ fontSize: 11, color: C.pink, margin: "6px 0 0" }}>Another account already uses this email.</p>}
        </div>
        <div>
          <label style={labelStyle}>Designation</label>
          <select value={designation} onChange={(e) => setDesignation(e.target.value)} style={{ ...inputStyle, width: "100%" }}>
            {DESIGNATIONS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        {!initial && <p style={{ fontSize: 11.5, color: C.mute, margin: 0 }}>A password is generated for the account and shown once. The teacher replaces it the first time they sign in.</p>}
        <PrimaryButton onClick={async () => {
          setBusy(true);
          const ok = await onSave({ name: name.trim(), email: email.trim().toLowerCase(), designation });
          setBusy(false);
          if (ok) onClose();
        }} disabled={!valid}>{initial ? "Save changes" : "Open account"}</PrimaryButton>
      </div>
    </Modal>
  );
}

export function TempPasswordModal({ info, onClose }) {
  return (
    <Modal title={info.fresh ? "Account opened" : "New password generated"} onClose={onClose}>
      <p style={{ fontSize: 12.5, color: C.body, margin: "0 0 12px", lineHeight: 1.55 }}>Share these sign-in details with <b>{info.name}</b>. The password is shown only this once, and they'll be asked to choose their own when they sign in.</p>
      <div style={{ border: `0.5px solid ${C.border}`, borderRadius: RADIUS.md, padding: "12px 14px", background: C.sidebar, marginBottom: SP.md }}>
        <p style={{ ...labelCaps, margin: 0 }}>Email</p>
        <p style={{ margin: "2px 0 10px", fontSize: 13, color: C.ink }}>{info.email}</p>
        <p style={{ ...labelCaps, margin: 0 }}>Temporary password</p>
        <p style={{ margin: "2px 0 0", fontSize: 15, color: C.purpleText, fontWeight: 600, fontFamily: "ui-monospace, Menlo, monospace", letterSpacing: 1 }}>{info.password}</p>
      </div>
      <PrimaryButton onClick={onClose}>Done</PrimaryButton>
    </Modal>
  );
}

export function TeachersView({ teachers, courses }) {
  const { act } = useData();
  const [settingPw, setSettingPw] = useState(null);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [password, setPassword] = useState(null);

  const q = search.toLowerCase();
  const rows = teachers.filter((t) => (t.name + " " + t.email + " " + t.designation).toLowerCase().includes(q));
  const assigned = (id) => courses.filter((c) => c.teacherId === id);
  const emails = teachers.map((t) => t.email);

  const create = async (data) => {
    const r = await act(() => api.teachers.create(data), ["teachers"]);
    if (r) setPassword({ name: r.teacher.name, email: r.teacher.email, password: r.password, fresh: true });
    return r;
  };
  const edit = (id, data) => act(() => api.teachers.update(id, data), ["teachers", "courses"]);
  const newPw = async (t) => {
    const r = await act(() => api.teachers.newPassword(t.id), ["teachers"]);
    if (r) setPassword({ name: t.name, email: t.email, password: r.password, fresh: false });
    return r;
  };
  const toggleStatus = (t) => edit(t.id, { status: t.status === "active" ? "suspended" : "active" });
  // Their courses become unassigned (done by the server).
  const remove = (id) => act(() => api.teachers.remove(id), ["teachers", "courses"]);

  return (
    <div>
      <TopBar title="Teachers" subtitle={`${teachers.length} accounts`} />
      <div style={{ display: "flex", gap: SP.md, marginBottom: SP.xl, alignItems: "center" }}>
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email, or designation" style={{ flex: "0 1 320px" }} />
        <PrimaryButton onClick={() => setCreating(true)} style={{ marginLeft: "auto" }}><UserPlus size={13} /> Open teacher account</PrimaryButton>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))", gap: SP.lg }}>
        {rows.map((t) => {
          const list = assigned(t.id);
          const active = t.status === "active";
          return (
            <Card key={t.id} style={{ padding: "18px 20px", opacity: active ? 1 : 0.7 }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <Avatar initials={initialsOf(t.name)} tint={active ? C.purpleTint : C.greyTint} text={active ? C.purple : C.greyText} size={38} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: SP.sm, flexWrap: "wrap" }}>
                    <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: C.ink }}>{t.name}</p>
                    {!active && <Pill bg={C.pinkTint} text={C.pink}>Suspended</Pill>}
                  </div>
                  <p style={{ margin: "2px 0 0", fontSize: 11.5, color: C.mute }}>{t.designation} · {t.email}</p>
                  {t.mustReset && <p style={{ margin: "4px 0 0", fontSize: 11, color: C.amber }}>Hasn't changed the temporary password yet</p>}
                </div>
                <ActionMenu items={[
                  { label: "Edit", icon: Pencil, onClick: () => setEditing(t) },
                  { label: "Generate new password", icon: KeyRound, onClick: () => setSettingPw(t) },
                  { label: active ? "Suspend" : "Reactivate", icon: active ? UserX : UserCheck, onClick: () => toggleStatus(t) },
                  { label: "Delete account", icon: Trash2, color: C.red, onClick: () => setRemoving(t) },
                ]} />
              </div>
              <p style={{ margin: `${SP.md}px 0 0`, fontSize: 12, color: list.length ? C.body : C.mute }}>{list.length ? `Teaches ${list.map((c) => `${c.code} (${c.batch})`).join(", ")} · ${list.reduce((n, c) => n + c.credits, 0)} credits` : "No courses this semester"}</p>
            </Card>
          );
        })}
        {rows.length === 0 && <p style={{ fontSize: 12.5, color: C.mute }}>No teachers match your search.</p>}
      </div>

      {creating && <TeacherModal existingEmails={emails} onClose={() => setCreating(false)} onSave={create} />}
      {editing && <TeacherModal initial={editing} existingEmails={emails} onClose={() => setEditing(null)} onSave={(data) => edit(editing.id, data)} />}
      {settingPw && <ConfirmModal danger={false} title="Generate a new password" message={`${settingPw.name}'s current password stops working. You'll see the new one once, and they'll choose their own at their next sign-in.`} confirmLabel="Generate password" onClose={() => setSettingPw(null)} onConfirm={() => newPw(settingPw)} />}
      {password && <TempPasswordModal info={password} onClose={() => setPassword(null)} />}
      {removing && <ConfirmModal title="Delete teacher account" message={`Delete ${removing.name}'s account? ${assigned(removing.id).length ? `Their ${assigned(removing.id).length} course(s) will become unassigned.` : "They have no assigned courses."} Suspending is usually the better choice if they may return.`} confirmLabel="Delete account" onClose={() => setRemoving(null)} onConfirm={() => remove(removing.id)} />}
    </div>
  );
}
