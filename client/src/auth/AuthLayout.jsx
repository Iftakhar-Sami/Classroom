import React from "react";
import { GraduationCap } from "lucide-react";
import { C, RADIUS, SP, sans, serif } from "../theme/tokens";
import { INSTITUTE } from "../lib/constants";

/* Centered card used by the sign-in, activation and password pages. */
export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div style={{ minHeight: "100vh", background: C.page, display: "flex", alignItems: "center", justifyContent: "center", padding: SP.xxl, fontFamily: sans, boxSizing: "border-box" }}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: SP.xl, justifyContent: "center" }}>
          <div style={{ width: 34, height: 34, borderRadius: RADIUS.sm + 2, background: C.purple, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <GraduationCap size={18} color="#fff" />
          </div>
          <div style={{ lineHeight: 1.2 }}>
            <div style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{INSTITUTE.app}</div>
            <div style={{ fontSize: 10.5, color: C.mute }}>{INSTITUTE.name}</div>
          </div>
        </div>
        <div style={{ background: C.card, border: `0.5px solid ${C.border}`, borderRadius: RADIUS.xl, padding: "28px 30px" }}>
          <h1 style={{ margin: 0, fontFamily: serif, fontWeight: 400, fontSize: 22, color: C.ink }}>{title}</h1>
          {subtitle && <p style={{ margin: "6px 0 0", fontSize: 12.5, color: C.mute, lineHeight: 1.5 }}>{subtitle}</p>}
          <div style={{ marginTop: SP.xl }}>{children}</div>
        </div>
        {footer && <div style={{ marginTop: SP.lg, textAlign: "center", fontSize: 12, color: C.mute }}>{footer}</div>}
      </div>
    </div>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return <p role="alert" style={{ margin: 0, padding: "9px 12px", borderRadius: RADIUS.sm, background: C.redTint, color: C.red, fontSize: 12 }}>{children}</p>;
}

export function LinkButton({ children, onClick }) {
  return <button type="button" onClick={onClick} style={{ border: "none", background: "transparent", padding: 0, color: C.purpleText, fontWeight: 600, cursor: "pointer", fontFamily: sans, fontSize: 12 }}>{children}</button>;
}
