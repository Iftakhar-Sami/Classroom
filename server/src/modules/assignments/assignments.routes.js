const { z } = require("zod");
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const upload = require("../../middleware/upload");
const fileStore = require("../../utils/fileStore");
const { authorize } = require("../../middleware/auth");
const s = require("./assignments.service");

const id = z.object({ id: z.coerce.number().int().positive() });
const bool = z.preprocess((v) => v === "true" || v === true, z.boolean());
const create = z.object({
  courseId: z.coerce.number().int().positive(),
  title: z.string().trim().min(1).max(200),
  instructions: z.string().trim().max(10000).default(""),
  due: z.coerce.date(),
  total: z.coerce.number().int().min(1).max(1000).default(10),
  allowLate: bool.default(true),
});
const download = (fn) => a(async (req, res) => { const f = await fn(req.user, req.params.id); await fileStore.download(res, f); });

const assignments = require("express").Router();
assignments.get("/", a(async (req, res) => res.json(await s.list(req.user))));
assignments.post("/", authorize("teacher"), upload.keep("file"), validate({ body: create }),
  a(async (req, res) => res.status(201).json(await s.create(req.user, req.body, req.file))));
assignments.patch("/:id", authorize("teacher"), validate({ params: id, body: z.object({ marksPublished: z.boolean() }) }),
  a(async (req, res) => res.json(await s.setMarksPublished(req.user, req.params.id, req.body.marksPublished))));
assignments.post("/:id/submission", authorize("student"), upload.keep("file"), validate({ params: id, body: z.object({ comment: z.string().max(2000).default("") }) }),
  a(async (req, res) => res.status(201).json(await s.submit(req.user, req.params.id, req.body, req.file))));
assignments.patch("/:id/submissions/:reg", authorize("teacher"),
  validate({ params: id.extend({ reg: z.string().regex(/^\d{10}$/) }), body: z.object({ mark: z.number().min(0).nullable().optional(), feedback: z.string().max(2000).optional() }) }),
  a(async (req, res) => res.json(await s.mark(req.user, req.params.id, req.params.reg, req.body))));
assignments.get("/:id/file", validate({ params: id }), download(s.assignmentFile));

const submissions = require("express").Router();
submissions.get("/:id/file", validate({ params: id }), download(s.submissionFile));

module.exports = { assignments, submissions };
