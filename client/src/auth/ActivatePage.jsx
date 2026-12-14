import React, { useState } from "react";
import { useAuth } from "./AuthContext";
import { AuthLayout, FormError, LinkButton } from "./AuthLayout";
import { PrimaryButton } from "../components/ui";
import { C, SP, inputStyle, labelStyle } from "../theme/tokens";

const DOMAIN = import.meta.env.VITE_STUDENT_EMAIL_DOMAIN || "student.iict.edu";

/* Students open their own account. The registration number is the first
   10 digits of the university email, so nothing else is needed — unless
   the student isn't on the IICT roster yet, then we ask for a name. */
export function ActivatePage({ onBack }) {
  const { activate } = useAuth();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [needName, setNeedName] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const reg = /^(\d{10})@/.exec(email.trim().toLowerCase())?.[1];
  const mismatch = confirm && password !== confirm;

  const submit = async (e) => {
    e.preventDefault();
    if (mismatch) return;
    setError(""); setBusy(true);
    try {
      await activate({ email: email.trim(), password, ...(name.trim() && { name: name.trim() }) });
    } catch (err) {
      if (/full name/.test(err.message)) setNeedName(true);
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Activate your account"
      subtitle={`Use your university email (your registration number @${DOMAIN}) and choose a password.`}
      footer={<>Already activated? <LinkButton onClick={onBack}>Sign in</LinkButton></>}
    >
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div>
          <label style={labelStyle} htmlFor="a-email">University email</label>
          <input id="a-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={`2022831001@${DOMAIN}`} style={{ ...inputStyle, width: "100%" }} required />
          {reg && <p style={{ margin: "6px 0 0", fontSize: 11.5, color: C.mute }}>Registration no. <b style={{ color: C.body }}>{reg}</b></p>}
        </div>
        {needName && (
          <div>
            <label style={labelStyle} htmlFor="a-name">Full name</label>
            <input id="a-name" value={name} onChange={(e) => setName(e.target.value)} style={{ ...inputStyle, width: "100%" }} required />
          </div>
        )}
        <div>
          <label style={labelStyle} htmlFor="a-pw">Password</label>
          <input id="a-pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" style={{ ...inputStyle, width: "100%" }} minLength={8} required />
        </div>
        <div>
          <label style={labelStyle} htmlFor="a-pw2">Confirm password</label>
          <input id="a-pw2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} style={{ ...inputStyle, width: "100%", borderColor: mismatch ? C.pink : C.border }} required />
          {mismatch && <p style={{ margin: "6px 0 0", fontSize: 11.5, color: C.pink }}>The passwords don't match.</p>}
        </div>
        <FormError>{error}</FormError>
        <PrimaryButton type="submit" disabled={busy || !email || password.length < 8 || mismatch} style={{ justifyContent: "center" }}>{busy ? "Activating…" : "Activate account"}</PrimaryButton>
      </form>
    </AuthLayout>
  );
}
