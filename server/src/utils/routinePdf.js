/* Renders a semester's routine as a PDF: a row per day and batch, and a
   time axis across the page. Every class is drawn from its real start to
   its real end, so a 9:00–1:00 class is as wide as it is long. Classes
   that overlap in one row are stacked. */
const fs = require("fs");
const PDFDocument = require("pdfkit");
const { levelLabel } = require("./levels");

const DAY_NAMES = { Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday" };
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const to12h = (t) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}`; };
const initials = (name) => (name || "").replace(/^(Dr\.|Prof\.)\s*/i, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").toUpperCase();

/* The hours the axis shows: at least 9:00–17:00, widened to fit every class. */
function timeRange(sessions) {
  let from = 9 * 60;
  let to = 17 * 60;
  for (const s of sessions) {
    from = Math.min(from, Math.floor(toMin(s.start) / 60) * 60);
    to = Math.max(to, Math.ceil(toMin(s.end) / 60) * 60);
  }
  return { from, to };
}

/* Puts overlapping classes on separate lanes: → [[session, …], …] */
function lanesFor(list) {
  const lanes = [];
  for (const s of [...list].sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end))) {
    const lane = lanes.find((l) => l[l.length - 1].end <= s.start);
    if (lane) lane.push(s); else lanes.push([s]);
  }
  return lanes;
}

/* sessions: [{ day, start, end, room, code, teacherName, batchId, cancelled }]
   batches: [{ id, name, level }] */
function writeRoutinePdf(filePath, { semesterName, batches, sessions, generatedAt = new Date() }) {
  // The uploads folder may not exist yet (fresh install, or `npm run db:seed`
  // before the server ever ran).
  fs.mkdirSync(require("path").dirname(filePath), { recursive: true });
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 28, autoFirstPage: true });
    const out = fs.createWriteStream(filePath);
    out.on("finish", resolve);
    out.on("error", reject);
    doc.pipe(out);

    const days = ["Sun", "Mon", "Tue", "Wed", "Thu"].concat(sessions.some((s) => s.day === "Fri") ? ["Fri"] : []);
    const left = 28;
    const pageW = doc.page.width - 56;
    const dayW = 58;
    const batchW = 78;
    const axisX = left + dayW + batchW;
    const axisW = pageW - dayW - batchW;
    const { from, to } = timeRange(sessions);
    const xAt = (t) => axisX + ((toMin(t) - from) / (to - from)) * axisW;
    const TOP = 100;
    const BOTTOM = doc.page.height - 44;
    // Fit the whole week on one page when the rows allow it; lanes shrink
    // from 31pt (three lines) to 19pt (two lines) before a second page is used.
    const rowsOf = (day) => batches.map((b) => lanesFor(sessions.filter((s) => s.day === day && s.batchId === b.id)).length || 1);
    const totalLanes = days.reduce((n, d) => n + rowsOf(d).reduce((a, b) => a + b, 0), 0);
    const LANE_H = Math.max(19, Math.min(31, Math.floor((BOTTOM - TOP - 2 * days.length * batches.length - 24) / Math.max(1, totalLanes))));
    const compact = LANE_H < 29;
    const ampm = (m) => { const h = Math.floor(m / 60); return `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`; };

    const gridLines = (y, h) => {
      for (let m = from; m <= to; m += 30) {
        const x = axisX + ((m - from) / (to - from)) * axisW;
        doc.save().moveTo(x, y).lineTo(x, y + h).lineWidth(m % 60 ? 0.3 : 0.6).strokeColor(m % 60 ? "#F1EEF0" : "#E2DEE1").stroke().restore();
      }
    };

    const header = () => {
      doc.font("Helvetica-Bold").fontSize(14).fillColor("#242231").text("Institute of Information & Communication Technology", left, 26, { width: pageW, align: "center" });
      doc.font("Helvetica").fontSize(11).fillColor("#5B5860").text(`Class routine — ${semesterName}`, { width: pageW, align: "center" });
      doc.fontSize(8).fillColor("#A3A0A8").text(`Published ${generatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`, { width: pageW, align: "center" });
      const y = 80;
      doc.rect(left, y, pageW, 20).fill("#EEEDFE");
      doc.fillColor("#3C3489").font("Helvetica-Bold").fontSize(8.5);
      doc.text("Day", left + 4, y + 6, { width: dayW - 8 });
      doc.text("Batch", left + dayW + 4, y + 6, { width: batchW - 8 });
      const hourW = axisW / ((to - from) / 60);
      for (let m = from; m < to; m += 60) {
        doc.text(ampm(m), axisX + ((m - from) / (to - from)) * axisW, y + 6, { width: hourW, align: "center", lineBreak: false });
      }
      return y + 20;
    };

    const block = (s, x, y, w, h) => {
      const muted = s.cancelled;
      doc.save().roundedRect(x + 1, y + 1, Math.max(w - 2, 4), h - 2, 3).fillAndStroke(muted ? "#F1F0EC" : s.extra ? "#FAEEDA" : "#EEEDFE", muted ? "#D3D1C7" : s.extra ? "#E7C98F" : "#CECBF6").restore();
      const tw = Math.max(w - 8, 4);
      const opts = { width: tw, lineBreak: false, ellipsis: true, height: 9 };
      const who = `${s.room}${s.teacherName ? ` · ${initials(s.teacherName)}` : ""}`;
      const when = `${to12h(s.start)}–${to12h(s.end)}`;
      doc.fillColor(muted ? "#A3A0A8" : "#3C3489").font("Helvetica-Bold").fontSize(compact ? 7 : 7.5).text(`${s.code}${muted ? " (cancelled)" : ""}`, x + 4, y + (compact ? 3 : 4), opts);
      doc.fillColor(muted ? "#A3A0A8" : "#5B5860").font("Helvetica").fontSize(compact ? 6.3 : 6.8);
      if (compact) doc.text(`${who} · ${when}`, x + 4, y + 10.5, opts);
      else { doc.text(who, x + 4, y + 13, opts); doc.text(when, x + 4, y + 21, opts); }
    };

    let y = header();
    for (const day of days) {
      const rows = batches.map((b) => ({ b, lanes: lanesFor(sessions.filter((s) => s.day === day && s.batchId === b.id)) }));
      const heights = rows.map(({ lanes }) => Math.max(1, lanes.length) * LANE_H + 2);
      const blockH = heights.reduce((a, b) => a + b, 0);
      if (y + blockH > BOTTOM) { doc.addPage(); y = header(); }
      doc.rect(left, y, dayW, blockH).fillAndStroke("#F7F5F9", "#EAE6E8");
      doc.fillColor("#242231").font("Helvetica-Bold").fontSize(8.5).text(DAY_NAMES[day], left + 4, y + blockH / 2 - 4, { width: dayW - 8 });
      rows.forEach(({ b, lanes }, i) => {
        const h = heights[i];
        doc.rect(left + dayW, y, batchW, h).stroke("#EAE6E8");
        doc.rect(axisX, y, axisW, h).stroke("#EAE6E8");
        gridLines(y, h);
        doc.fillColor("#242231").font("Helvetica-Bold").fontSize(8).text(b.name, left + dayW + 4, y + 4, { width: batchW - 8, lineBreak: false });
        doc.fillColor("#A3A0A8").font("Helvetica").fontSize(7).text(levelLabel(b.level), left + dayW + 4, y + (compact ? 13 : 15), { width: batchW - 8, lineBreak: false });
        lanes.forEach((lane, li) => lane.forEach((s) => block(s, xAt(s.start), y + 1 + li * LANE_H, xAt(s.end) - xAt(s.start), LANE_H)));
        y += h;
      });
    }

    const teachers = [...new Set(sessions.map((s) => s.teacherName).filter(Boolean))].sort();
    if (teachers.length) {
      if (y + 24 > doc.page.height - 30) { doc.addPage(); y = 30; }
      doc.fillColor("#5B5860").font("Helvetica").fontSize(7.5).text(`Teachers: ${teachers.map((t) => `${initials(t)} = ${t}`).join(" · ")}`, left, y + 8, { width: pageW });
    }
    doc.end();
  });
}

module.exports = { writeRoutinePdf, timeRange, lanesFor };
