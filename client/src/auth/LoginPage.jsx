import React, { useState } from "react";
import { useAuth } from "./AuthContext";
import { AuthLayout, FormError, LinkButton } from "./AuthLayout";
import { PrimaryButton } from "../components/ui";
import { C, SP, inputStyle, labelStyle } from "../theme/tokens";

const DEMO = [
  ["IICT office", "admin@iict.edu", "Admin@123"],
  ["Teacher", "kamal.ahmed@iict.edu", "Teacher@123"],
  ["Student", "2022831001@student.iict.edu", "Student@123"],
];

/* One sign-in for everyone. The role comes from the account:
   the IICT office (admin), teachers (accounts opened by the office) and
   students (who activate with their university email). */
export function LoginPage({ onActivate }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try { await signIn(email.trim(), password); } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Teachers use the email and password the IICT office gave them. Students use their university email."
      footer={<>New student? <LinkButton onClick={onActivate}>Activate your account</LinkButton></>}
    >
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: SP.md }}>
        <div>
          <label style={labelStyle} htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@iict.edu" style={{ ...inputStyle, width: "100%" }} required />
        </div>
        <div>
          <label style={labelStyle} htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ ...inputStyle, width: "100%" }} required />
        </div>
        <FormError>{error}</FormError>
        <PrimaryButton type="submit" disabled={busy || !email || !password} style={{ justifyContent: "center" }}>{busy ? "Signing in…" : "Sign in"}</PrimaryButton>
      </form>
      {import.meta.env.DEV && (
        <div style={{ marginTop: SP.xl, borderTop: `0.5px solid ${C.border}`, paddingTop: SP.md }}>
          <p style={{ margin: `0 0 ${SP.sm}px`, fontSize: 10.5, fontWeight: 600, color: C.mute, textTransform: "uppercase", letterSpacing: 0.4 }}>Demo accounts</p>
          {DEMO.map(([label, e, p]) => (
            <button key={e} type="button" onClick={() => { setEmail(e); setPassword(p); }} style={{ display: "flex", width: "100%", gap: 8, border: "none", background: "transparent", padding: "4px 0", cursor: "pointer", fontSize: 11.5, color: C.body, textAlign: "left" }}>
              <span style={{ width: 70, color: C.mute }}>{label}</span><span>{e}</span>
            </button>
          ))}
        </div>
      )}
    </AuthLayout>
  );
}
