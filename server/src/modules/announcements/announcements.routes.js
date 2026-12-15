const router = require("express").Router();
const { z } = require("zod");
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const upload = require("../../middleware/upload");
const { download } = require("../../utils/fileStore");
const { authorize } = require("../../middleware/auth");
const s = require("./announcements.service");

const id = z.object({ id: z.coerce.number().int().positive() });
const body = z.object({
  courseId: z.coerce.number().int().positive().nullable().optional().or(z.literal("").transform(() => null)),
  // Assignments aren't posted as notices; they live on the Assignments page.
  category: z.enum(["notice", "exam", "results", "event"]).default("notice"),
  audience: z.enum(["all", "teachers", "students"]).default("all"),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).default(""),
  due: z.coerce.date().nullable().optional().or(z.literal("").transform(() => null)),
});

router.get("/", a(async (req, res) => res.json(await s.list(req.user))));
router.post("/", authorize("admin", "teacher"), upload.keep("file"), validate({ body }),
  a(async (req, res) => res.status(201).json(await s.create(req.user, req.body, req.file))));
router.delete("/:id", authorize("admin", "teacher"), validate({ params: id }), a(async (req, res) => { await s.remove(req.user, req.params.id); res.status(204).end(); }));
router.get("/:id/file", validate({ params: id }), a(async (req, res) => { const f = await s.file(req.user, req.params.id); await download(res, f); }));

module.exports = router;
