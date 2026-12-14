const router = require("express").Router();
const { z } = require("zod");
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authorize } = require("../../middleware/auth");
const s = require("./attendance.service");

const courseId = z.object({ courseId: z.coerce.number().int().positive() });

router.get("/", a(async (req, res) => res.json(await s.all(req.user))));
router.post("/:courseId/dates", authorize("teacher"),
  validate({ params: courseId, body: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }) }),
  a(async (req, res) => res.status(201).json(await s.addDate(req.user, req.params.courseId, req.body.date))));
router.delete("/:courseId/dates/:dateId", authorize("teacher"),
  validate({ params: courseId.extend({ dateId: z.coerce.number().int().positive() }) }),
  a(async (req, res) => res.json(await s.removeDate(req.user, req.params.courseId, req.params.dateId))));
router.put("/:courseId/marks", authorize("teacher"),
  validate({ params: courseId, body: z.object({ dateId: z.number().int().positive(), reg: z.string().regex(/^\d{10}$/), present: z.boolean() }) }),
  a(async (req, res) => res.json(await s.setMark(req.user, req.params.courseId, req.body))));

module.exports = router;
