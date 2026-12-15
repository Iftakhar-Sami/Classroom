/* Uploaded files live in UPLOAD_DIR. With FILES_IN_DB=true every saved file
   is also copied into the database (stored_files), and a file missing from
   the disk is restored from there before it is sent. That keeps uploads
   and routine PDFs on hosts whose disk is wiped on restart. */
const fs = require("fs");
const path = require("path");
const config = require("../config");

const PART = 512 * 1024;
const model = () => require("../models").StoredFile;
const local = (name) => path.join(config.uploadDir, path.basename(name));

async function save(name) {
  if (!config.filesInDb || !name) return;
  const data = await fs.promises.readFile(local(name));
  const StoredFile = model();
  await StoredFile.destroy({ where: { name } });
  for (let i = 0, part = 0; i < data.length || part === 0; i += PART, part++) {
    await StoredFile.create({ name, part, data: data.subarray(i, i + PART) });
  }
}

async function remove(name) {
  if (!config.filesInDb || !name) return;
  await model().destroy({ where: { name } });
}

/* Makes sure the file is on the disk; returns false if it can't be found. */
async function ensureLocal(name) {
  const file = local(name);
  if (fs.existsSync(file)) return true;
  if (!config.filesInDb) return false;
  const parts = await model().findAll({ where: { name }, order: [["part", "ASC"]] });
  if (!parts.length) return false;
  await fs.promises.mkdir(config.uploadDir, { recursive: true });
  await fs.promises.writeFile(file, Buffer.concat(parts.map((p) => p.data)));
  return true;
}

/* Sends a stored file ({ path, name }) as a download. */
async function download(res, f) {
  if (!(await ensureLocal(path.basename(f.path)))) return res.status(404).json({ error: "This file is no longer on the server." });
  return res.download(f.path, f.name);
}

/* Express middleware for routes that keep an uploaded file: copies it into
   the database, and drops the copy again if the request then fails. */
function keepUpload(req, res, next) {
  const name = req.file?.filename;
  if (!config.filesInDb || !name) return next();
  res.on("finish", () => { if (res.statusCode >= 400) remove(name).catch(() => {}); });
  save(name).then(() => next(), next);
}

module.exports = { save, remove, ensureLocal, download, keepUpload };
