import React, { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { AuthLayout, FormError, LinkButton } from "./AuthLayout";
import { GhostButton, PrimaryButton } from "../components/ui";
import { C, SP, inputStyle, labelStyle } from "../theme/tokens";

/* Demo quick sign-in: shown in development, and online when the server
   runs with DEMO_DATA=true. */
const DEMO = [
  ["Admin", "admin@iict.edu", "Admin@123"],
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
  const [demo, setDemo] = useState(import.meta.env.DEV);

  useEffect(() => {
    let live = true;
    const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
    fetch(`${base}/auth/demo`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (live && d?.demo) setDemo(true); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const quick = async (e, p) => {
    setEmail(e); setPassword(p); setError(""); setBusy(true);
    try { await signIn(e, p); } catch (err) { setError(err.message); setBusy(false); }
  };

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
      {demo && (
        <div style={{ marginTop: SP.xl, borderTop: `0.5px solid ${C.border}`, paddingTop: SP.md }}>
          <p style={{ margin: `0 0 ${SP.sm}px`, fontSize: 10.5, fontWeight: 600, color: C.mute, textTransform: "uppercase", letterSpacing: 0.4 }}>Try the demo as</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: SP.sm }}>
            {DEMO.map(([label, e, p]) => (
              <GhostButton key={e} disabled={busy} onClick={() => quick(e, p)} title={e} style={{ justifyContent: "center" }}>{label}</GhostButton>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
