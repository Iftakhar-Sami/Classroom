const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const upload = require("../../middleware/upload");
const { authorize } = require("../../middleware/auth");
const schemas = require("./students.schemas");
const c = require("./students.controller");

const students = require("express").Router();
students.use(authorize("admin"));
students.get("/", validate({ query: schemas.list }), a(c.list));
students.post("/", validate({ body: schemas.create }), a(c.create));
students.delete("/:reg", validate({ params: schemas.reg }), a(c.remove));

/* New batches take a multipart form: name, session and an optional student
   list file (.csv or .pdf). */
const batches = require("express").Router();
batches.get("/", a(c.listBatches));
/* Adding a batch takes two steps: preview (nothing saved), then create with
   `confirm` = the batch name typed again. Removing needs the name too. */
batches.post("/preview", authorize("admin"), upload.single("file"), validate({ body: schemas.batch }), a(c.previewBatch));
batches.post("/", authorize("admin"), upload.single("file"), validate({ body: schemas.batch }), a(c.createBatch));
batches.get("/:id/removal", authorize("admin"), validate({ params: schemas.id }), a(c.removalCheck));
batches.delete("/:id", authorize("admin"), validate({ params: schemas.id, body: schemas.confirm }), a(c.removeBatch));
batches.post("/:id/students/import", authorize("admin"), upload.single("file"), validate({ params: schemas.id }), a(c.importStudents));

module.exports = { students, batches };
