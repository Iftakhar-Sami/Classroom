import { createPortal } from "react-dom";
import React, { useState, useEffect, useRef } from "react";
import { Search, Check, X, ChevronLeft, MoreHorizontal } from "lucide-react";
import { C, RADIUS, SP, inputStyle, labelStyle, sans, serif } from "../theme/tokens";

export function Pill({ children, bg, text }) {
  return <span style={{ fontSize: 10.5, fontWeight: 600, color: text, background: bg, padding: "4px 10px", borderRadius: 20, letterSpacing: 0.2, whiteSpace: "nowrap", lineHeight: 1.4 }}>{children}</span>;
}

export function SectionTitle({ children, right }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: SP.md, gap: SP.sm, flexWrap: "wrap" }}>
      <h3 style={{ margin: 0, fontSize: 14, color: C.ink, fontWeight: 600 }}>{children}</h3>
      {right}
    </div>
  );
}

export function Card({ children, style }) {
  return <div style={{ border: `0.5px solid ${C.border}`, borderRadius: RADIUS.xl, background: C.card, padding: "22px 24px", boxShadow: "0 1px 3px rgba(36,34,49,0.04)", ...style }}>{children}</div>;
}

export function PrimaryButton({ children, onClick, disabled, style, type = "button" }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} style={{ height: 36, padding: "0 16px", fontSize: 12.5, borderRadius: RADIUS.md, display: "flex", alignItems: "center", gap: 6, background: disabled ? C.mute : C.purple, color: "#fff", border: "none", cursor: disabled ? "not-allowed" : "pointer", fontFamily: sans, fontWeight: 500, ...style }}>
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, style, active, disabled, title }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title} style={{ opacity: disabled ? 0.6 : 1, height: 32, padding: "0 12px", fontSize: 12, borderRadius: RADIUS.sm + 1, display: "flex", alignItems: "center", gap: 6, background: active ? C.purpleTint : "transparent", color: active ? C.purpleText : C.body, border: `0.5px solid ${active ? "transparent" : C.border}`, cursor: "pointer", fontFamily: sans, fontWeight: 500, whiteSpace: "nowrap", ...style }}>
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, onClick, title, color, style }) {
  return (
    <button onClick={onClick} title={title} style={{ width: 28, height: 28, borderRadius: RADIUS.sm, border: `0.5px solid ${C.border}`, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, ...style }}>
      <Icon size={13} color={color || C.body} />
    </button>
  );
}

export function AttendanceToggle({ checked, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={disabled ? "Not on the roster" : checked ? "Mark absent" : "Mark present"}
      style={{
        width: 22, height: 22, borderRadius: 6, display: "inline-flex", alignItems: "center", justifyContent: "center",
        border: `1.5px solid ${checked ? C.green : C.border}`,
        background: checked ? C.greenTint : disabled ? C.greyTint : C.card,
        cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, padding: 0,
      }}
    >
      {checked && <Check size={13} color={C.green} strokeWidth={3} />}
    </button>
  );
}

export function Avatar({ initials, tint, text, size = 32 }) {
  return <div style={{ width: size, height: size, borderRadius: "50%", background: tint, color: text, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.34, fontWeight: 600, flexShrink: 0 }}>{initials}</div>;
}

/* A consistent search field — flex-based, so the icon never drifts out of
   alignment the way an absolutely-positioned icon can. */
export function SearchInput({ value, onChange, placeholder, style }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, height: 36, padding: "0 12px", borderRadius: RADIUS.sm + 1, border: `0.5px solid ${C.border}`, background: C.card, boxSizing: "border-box", ...style }}>
      <Search size={13} color={C.mute} style={{ flexShrink: 0 }} />
      <input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 12.5, fontFamily: sans, color: C.ink, height: "100%" }}
      />
    </div>
  );
}

export function Modal({ title, onClose, children, width = 480 }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(36,34,49,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60, padding: SP.xl }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: C.card, borderRadius: RADIUS.xl, padding: "22px 24px", width, maxWidth: "94vw", maxHeight: "86vh", overflow: "auto", border: `0.5px solid ${C.border}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: SP.lg }}>
          <h3 style={{ margin: 0, fontSize: 15, fontFamily: serif, color: C.ink, fontWeight: 400 }}>{title}</h3>
          <button onClick={onClose} style={{ border: "none", background: "transparent", cursor: "pointer", color: C.mute, padding: 4, display: "flex" }}><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function NotEligiblePill() {
  return <Pill bg={C.redTint} text={C.red}>Below 50% · not eligible for exam</Pill>;
}

/*  SUPER ADMIN — overview                                                 */
export function StatCard({ icon: Icon, value, label, tone = "purple" }) {
  const tint = tone === "pink" ? C.pinkTint : C.purpleTint;
  const text = tone === "pink" ? C.pink : C.purpleText;
  return (
    <Card style={{ padding: "18px 20px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: "50%", background: tint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Icon size={18} color={text} />
        </div>
        <div>
          <p style={{ margin: 0, fontSize: 24, fontWeight: 700, color: tone === "pink" ? C.pink : C.purple, lineHeight: 1.1, fontFamily: serif }}>{value}</p>
          <p style={{ margin: "2px 0 0", fontSize: 11.5, color: C.mute }}>{label}</p>
        </div>
      </div>
    </Card>
  );
}

export function ConfirmModal({ title, message, confirmLabel, onClose, onConfirm, danger = true }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p style={{ fontSize: 12.5, color: C.body, margin: "0 0 16px", lineHeight: 1.55 }}>{message}</p>
      <div style={{ display: "flex", gap: SP.sm }}>
        <PrimaryButton onClick={() => { onConfirm(); onClose(); }} style={danger ? { background: C.red } : undefined}>{confirmLabel}</PrimaryButton>
        <GhostButton onClick={onClose} style={{ height: 36 }}>Keep it</GhostButton>
      </div>
    </Modal>
  );
}

export function TextPromptModal({ title, intro, label, placeholder, confirmLabel, onClose, onConfirm, danger }) {
  const [text, setText] = useState("");
  return (
    <Modal title={title} onClose={onClose}>
      {intro && <div style={{ fontSize: 12.5, color: C.body, margin: "0 0 12px", lineHeight: 1.55 }}>{intro}</div>}
      <label style={labelStyle}>{label}</label>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={placeholder} style={{ ...inputStyle, width: "100%", resize: "vertical", marginBottom: SP.md }} />
      <PrimaryButton onClick={() => { onConfirm(text.trim()); onClose(); }} disabled={!text.trim()} style={danger ? { background: text.trim() ? C.pink : C.mute } : undefined}>{confirmLabel}</PrimaryButton>
    </Modal>
  );
}

/* Compact session row used in the simplified routine grid. A single kebab
   menu replaces the row of always-visible action icons from the old design,
   so the day column reads as a clean list rather than a control panel. */
/* A single "⋯" menu for row actions, so tables and cards stay calm. */
export function ActionMenu({ items }) {
  // The list is drawn in a portal at the page level, so a card or table
  // with overflow hidden can't clip it; it opens upwards near the bottom of
  // the window and closes on scroll or resize.
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);
  const list = items.filter(Boolean);
  useEffect(() => {
    if (!pos) return undefined;
    const close = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setPos(null); };
    const dismiss = () => setPos(null);
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => { document.removeEventListener("mousedown", close); window.removeEventListener("resize", dismiss); window.removeEventListener("scroll", dismiss, true); };
  }, [pos]);
  const toggle = () => {
    if (pos) { setPos(null); return; }
    const r = btn.current.getBoundingClientRect();
    const height = list.length * 36 + 8;
    const up = r.bottom + height + 8 > window.innerHeight && r.top > height + 8;
    setPos({ right: Math.max(8, window.innerWidth - r.right), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
  };
  return (
    <div style={{ display: "inline-flex" }}>
      <button ref={btn} onClick={(e) => { e.stopPropagation(); toggle(); }} title="Actions" aria-haspopup="menu" aria-expanded={!!pos} style={{ width: 28, height: 28, border: "none", background: pos ? C.greyTint : "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.body, borderRadius: RADIUS.sm }}>
        <MoreHorizontal size={16} />
      </button>
      {pos && createPortal(
        <div ref={menu} role="menu" style={{ position: "fixed", ...pos, background: C.card, border: `0.5px solid ${C.border}`, borderRadius: RADIUS.sm + 1, boxShadow: "0 6px 18px rgba(36,34,49,0.14)", zIndex: 1000, minWidth: 170, overflow: "hidden", textAlign: "left" }}>
          {list.map((it) => {
            const Icon = it.icon;
            return (
              <button key={it.label} role="menuitem" onClick={(e) => { e.stopPropagation(); setPos(null); it.onClick(); }} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "9px 12px", border: "none", background: "transparent", cursor: "pointer", fontSize: 12, color: it.color || C.ink, fontFamily: sans, textAlign: "left", whiteSpace: "nowrap" }}>
                {Icon && <Icon size={12} />} {it.label}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}

export function BackLink({ onClick, children }) {
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 4, border: "none", background: "transparent", cursor: "pointer", color: C.mute, fontSize: 12, fontFamily: sans, padding: 0, marginBottom: SP.lg }}>
      <ChevronLeft size={14} /> {children}
    </button>
  );
}

/* Chips to pick an academic semester. Shows only semesters that have
   courses for this user; the running one is labelled "current". */
export function SemesterPicker({ semesters, courses, value, onChange }) {
  const withCourses = semesters.filter((s) => courses.some((c) => c.semesterId === s.id)).slice().reverse();
  if (withCourses.length < 2) return null;
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: SP.md }}>
      <span style={{ fontSize: 10.5, fontWeight: 600, color: C.mute, textTransform: "uppercase", letterSpacing: 0.4, marginRight: 2 }}>Semester</span>
      {withCourses.map((s) => (
        <GhostButton key={s.id} active={value === s.id} onClick={() => onChange(s.id)}>{s.name}{s.status === "active" ? " (current)" : ""}</GhostButton>
      ))}
    </div>
  );
}

/* Picks the semester a history-aware page opens on: the running one if the
   user has courses there, else the latest with courses. */
export function defaultSemesterId(semesters, courses) {
  const active = semesters.find((s) => s.status === "active");
  if (active && courses.some((c) => c.semesterId === active.id)) return active.id;
  const withCourses = semesters.filter((s) => courses.some((c) => c.semesterId === s.id));
  return withCourses[withCourses.length - 1]?.id ?? active?.id;
}
