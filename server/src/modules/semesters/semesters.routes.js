const router = require("express").Router();
const { z } = require("zod");
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authorize } = require("../../middleware/auth");
const s = require("./semesters.service");

router.get("/", a(async (_req, res) => res.json(await s.list())));
router.get("/start-next/preview", authorize("admin"), a(async (_req, res) => res.json(await s.preview())));
router.post("/start-next", authorize("admin"), validate({ body: z.object({ name: z.string().trim().min(2).max(60), closing: z.string().trim().max(60).optional() }) }),
  a(async (req, res) => res.status(201).json(await s.startNext(req.body, req.user))));
router.post("/:id/undo-start", authorize("admin"), validate({ params: z.object({ id: z.coerce.number().int().positive() }) }),
  a(async (req, res) => res.json(await s.undoStart(req.params.id))));

module.exports = router;
