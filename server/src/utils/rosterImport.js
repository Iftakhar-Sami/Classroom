/* Reads a student list from an uploaded CSV or PDF. Every line that holds a
   10-digit registration number and a name becomes one student; header rows
   and anything else are skipped. Works with columns in any order, e.g.
   "reg,name", "Name;Registration No" or "1  2025831001  Arif Hossain". */
const fs = require("fs");

const REG = /(?<!\d)(\d{10})(?!\d)/;

function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
    } else if (!quoted && (ch === "," || ch === ";" || ch === "\t")) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const cleanName = (s) => s.replace(/\s+/g, " ").replace(/^[\s,;:|.\-–—]+|[\s,;:|\-–—]+$/g, "").trim();
const looksLikeName = (s) => /[A-Za-zঀ-৿]{2,}/.test(s) && !/^(reg|registration|name|student|id|serial|sl|no)\b/i.test(s.trim());

/* One text line → { reg, name } or null. */
function parseLine(line, { csv }) {
  const m = REG.exec(line);
  if (!m) return null;
  const reg = m[1];
  let name = "";
  if (csv) {
    const cells = splitCsvLine(line).filter((c) => c && !REG.test(c) && !/^\d+$/.test(c));
    name = cells.find(looksLikeName) || "";
  } else {
    // PDF text: take what follows the reg, or what precedes it if nothing follows.
    const after = cleanName(line.slice(m.index + 10).replace(/\d+/g, " "));
    const before = cleanName(line.slice(0, m.index).replace(/\d+/g, " "));
    name = looksLikeName(after) ? after : looksLikeName(before) ? before : "";
  }
  name = cleanName(name).slice(0, 120);
  return name.length >= 2 ? { reg, name } : { reg, name: "", error: "no name" };
}

function parseText(text, opts) {
  const students = [];
  const problems = [];
  const seen = new Set();
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const row = parseLine(line, opts);
    if (!row) return;
    if (row.error) { problems.push(`Line ${i + 1}: ${row.reg} has no name`); return; }
    if (seen.has(row.reg)) return;
    seen.add(row.reg);
    students.push(row);
  });
  return { students, problems };
}

async function pdfText(filePath) {
  const { PDFParse } = require("pdf-parse");
  const parser = new PDFParse({ data: fs.readFileSync(filePath) });
  try {
    return (await parser.getText()).text;
  } finally {
    await parser.destroy();
  }
}

/* file: a multer file. Returns { students: [{reg, name}], problems: [] }. */
async function readStudentFile(file) {
  const ext = (file.originalname.split(".").pop() || "").toLowerCase();
  const isPdf = ext === "pdf" || file.mimetype === "application/pdf";
  if (isPdf) return parseText(await pdfText(file.path), { csv: false });
  if (!["csv", "txt"].includes(ext) && !/csv|text\/plain/.test(file.mimetype || "")) {
    const err = new Error("Upload the student list as a .csv or .pdf file.");
    err.status = 400;
    throw err;
  }
  return parseText(fs.readFileSync(file.path, "utf8").replace(/^﻿/, ""), { csv: true });
}

module.exports = { readStudentFile, parseText };
