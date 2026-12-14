const router = require("express").Router();
const { z } = require("zod");
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authorize } = require("../../middleware/auth");
const s = require("./enrollments.service");

const id = z.object({ id: z.coerce.number().int().positive() });

router.post("/requests", authorize("student"), validate({ body: z.object({ courseId: z.coerce.number().int().positive() }) }),
  a(async (req, res) => res.status(201).json(await s.requestJoin(req.user, req.body.courseId))));
router.get("/requests", authorize("teacher", "student"), a(async (req, res) => res.json(await s.listRequests(req.user))));
router.post("/requests/:id/decision", authorize("teacher"), validate({ params: id, body: z.object({ approve: z.boolean() }) }),
  a(async (req, res) => res.json(await s.decide(req.user, req.params.id, req.body.approve))));

module.exports = router;
