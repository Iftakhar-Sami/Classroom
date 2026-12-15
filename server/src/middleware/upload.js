const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const config = require("../config");

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: config.uploadDir,
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${path.extname(file.originalname).slice(0, 10)}`),
});

/* 20 MB per file. Stored under UPLOAD_DIR with a random name; the original
   name is kept in the database and used on download. */
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

/* For files the app keeps (contents, notices, assignments, submissions):
   also copied into the database when FILES_IN_DB=true. Student lists use
   upload.single, since they are read once and deleted. */
upload.keep = (field) => [upload.single(field), require("../utils/fileStore").keepUpload];

module.exports = upload;
