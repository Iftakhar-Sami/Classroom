export const C = {
  page: "#F3F1EC", card: "#FDFCFA", sidebar: "#F7F5F9", border: "#EAE6E8",
  ink: "#242231", body: "#5B5860", mute: "#A3A0A8",
  purple: "#3C3489", purpleText: "#534AB7", purpleTint: "#EEEDFE",
  green: "#085041", greenTint: "#E1F5EE",
  amber: "#854F0B", amberTint: "#FDF3E4",
  pink: "#993556", pinkTint: "#FBEAF0",
  greyTint: "#F1EFE8", greyText: "#444441",
  red: "#B23B3B", redTint: "#FBEAEA",
};

export const serif = "Georgia, 'Palatino Linotype', Palatino, serif";

export const sans = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/* A single spacing scale used everywhere, so gaps/paddings read as one system */
export const SP = { xs: 4, sm: 8, md: 14, lg: 20, xl: 26, xxl: 34 };

export const RADIUS = { sm: 8, md: 10, lg: 14, xl: 16 };

export const inputStyle = { fontSize: 12.5, padding: "9px 12px", borderRadius: RADIUS.sm + 1, border: `0.5px solid ${C.border}`, fontFamily: sans, color: C.ink, background: C.card, boxSizing: "border-box" };

export const labelStyle = { display: "block", fontSize: 11, fontWeight: 600, color: C.body, marginBottom: 6 };

export const labelCaps = { fontSize: 10.5, fontWeight: 600, color: C.mute, textTransform: "uppercase", letterSpacing: 0.4 };

export const thStyle = { textAlign: "left", fontSize: 10.5, color: C.mute, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.3, padding: "12px 14px", borderBottom: `0.5px solid ${C.border}` };

export const tdStyle = { padding: "13px 14px", borderBottom: `0.5px solid ${C.border}`, color: C.ink };

export const numInput = { width: 52, fontSize: 12, padding: "4px 6px", borderRadius: RADIUS.sm - 2, border: `0.5px solid ${C.border}`, boxSizing: "border-box" };

export const CAT_COLOR = {
  exam: { text: C.pink, tint: C.pinkTint, label: "Exam" },
  notice: { text: C.body, tint: C.greyTint, label: "Notice" },
  results: { text: C.purpleText, tint: C.purpleTint, label: "Results" },
  event: { text: C.amber, tint: C.amberTint, label: "Event" },
  routine: { text: C.green, tint: C.greenTint, label: "Routine" },
};

export const COURSE_TINTS = [
  { tint: C.purpleTint, tintText: C.purple }, { tint: C.pinkTint, tintText: C.pink },
  { tint: C.greenTint, tintText: "#0F6E56" }, { tint: C.amberTint, tintText: C.amber },
];
