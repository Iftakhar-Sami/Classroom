import React, { useState } from "react";
import { useAuth } from "./AuthContext";
import { AuthLayout, FormError, LinkButton } from "./AuthLayout";
import { PrimaryButton } from "../components/ui";
import { C, SP, inputStyle, labelStyle } from "../theme/tokens";

/* Shown on its own when an account still has the temporary password the
   IICT office set (forced), and from the account menu otherwise. */
export function ChangePasswordForm({ forced, onDone }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const mismatch = confirm && next !== confirm;

  const submit = async (e) => {
    e.preventDefault();
    if (mismatch) return;
    setError(""); setBusy(true);
    try { await changePassword(current, next); onDone?.(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
      <div>
        <label style={labelStyle} htmlFor="c-cur">{forced ? "Temporary password" : "Current password"}</label>
        <input id="c-cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} style={{ ...inputStyle, width: "100%" }} required />
      </div>
      <div>
        <label style={labelStyle} htmlFor="c-new">New password</label>
        <input id="c-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="At least 8 characters" style={{ ...inputStyle, width: "100%" }} minLength={8} required />
      </div>
      <div>
        <label style={labelStyle} htmlFor="c-new2">Confirm new password</label>
        <input id="c-new2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} style={{ ...inputStyle, width: "100%", borderColor: mismatch ? C.pink : C.border }} required />
        {mismatch && <p style={{ margin: "6px 0 0", fontSize: 11.5, color: C.pink }}>The passwords don't match.</p>}
      </div>
      <FormError>{error}</FormError>
      <PrimaryButton type="submit" disabled={busy || !current || next.length < 8 || mismatch} style={{ justifyContent: "center" }}>{busy ? "Saving…" : "Save new password"}</PrimaryButton>
    </form>
  );
}

export function ChangePasswordPage() {
  const { user, signOut } = useAuth();
  return (
    <AuthLayout
      title="Set a new password"
      subtitle={`Welcome, ${user.name}. The IICT office set a temporary password for your account. Choose your own before you continue.`}
      footer={<LinkButton onClick={signOut}>Sign out</LinkButton>}
    >
      <ChangePasswordForm forced />
    </AuthLayout>
  );
}
