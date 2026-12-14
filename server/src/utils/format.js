const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* "2026-07-22" or a Date → "22 Jul" */
function dayMonth(value) {
  const d = typeof value === "string" ? new Date(value + "T00:00:00") : new Date(value);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
const monthYear = (d = new Date()) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

function relative(date) {
  const diff = Date.now() - new Date(date).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return "Just now";
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return dayMonth(date);
}
const initialsOf = (name) => name.replace(/^(Dr\.|Prof\.)\s*/i, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

module.exports = { dayMonth, monthYear, relative, initialsOf };
