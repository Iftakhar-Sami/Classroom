const router = require("express").Router();
const { z } = require("zod");
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authorize } = require("../../middleware/auth");
const s = require("./catalog.service");

const id = z.object({ id: z.coerce.number().int().positive() });
const course = z.object({
  level: z.coerce.number().int().min(1).max(8),
  code: z.string().trim().min(2).max(20),
  title: z.string().trim().min(2).max(120),
  credits: z.coerce.number().min(0.5).max(6).default(3),
  kind: z.enum(["theory", "lab", "project"]).default("theory"),
});

router.get("/", a(async (_req, res) => res.json(await s.list())));
router.post("/", authorize("admin"), validate({ body: course }), a(async (req, res) => res.status(201).json(await s.create(req.body))));
router.patch("/:id", authorize("admin"), validate({ params: id, body: course.partial() }), a(async (req, res) => res.json(await s.update(req.params.id, req.body))));
router.delete("/:id", authorize("admin"), validate({ params: id }), a(async (req, res) => { await s.remove(req.params.id); res.status(204).end(); }));

module.exports = router;
