const router = require("express").Router();
const { z } = require("zod");
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authorize } = require("../../middleware/auth");
const s = require("./grades.service");

const courseId = z.object({ courseId: z.coerce.number().int().positive() });
const reg = z.string().regex(/^\d{10}$/);
const json = (fn) => a(async (req, res) => res.json(await fn(req)));

router.get("/", json((req) => s.all(req.user)));
// Teacher
router.put("/:courseId/marks", authorize("teacher"),
  validate({ params: courseId, body: z.object({
    reg, midterm1: z.number().min(0).max(20).optional(), midterm2: z.number().min(0).max(20).optional(), evaluation: z.number().min(0).max(10).optional(),
  }) }),
  json((req) => s.setMarks(req.user, req.params.courseId, req.body)));
router.put("/:courseId/method", authorize("teacher"),
  validate({ params: courseId, body: z.object({ method: z.enum(["best", "average", "weighted"]), bestWeight: z.number().int().min(50).max(100).optional() }) }),
  json((req) => s.setMethod(req.user, req.params.courseId, req.body)));
router.post("/:courseId/reopen", authorize("teacher"), validate({ params: courseId }), json((req) => s.reopen(req.user, req.params.courseId)));
router.post("/:courseId/publish", authorize("teacher"), validate({ params: courseId }), json((req) => s.publish(req.user, req.params.courseId)));
router.post("/:courseId/draft", authorize("teacher"), validate({ params: courseId }), json((req) => s.backToDraft(req.user, req.params.courseId)));
router.post("/:courseId/send", authorize("teacher"), validate({ params: courseId }), json((req) => s.send(req.user, req.params.courseId)));
router.post("/:courseId/queries/:reg/answer", authorize("teacher"),
  validate({ params: courseId.extend({ reg }), body: z.object({ reply: z.string().trim().min(1).max(1000) }) }),
  json((req) => s.answer(req.user, req.params.courseId, req.params.reg, req.body.reply)));
// Student
router.post("/:courseId/query", authorize("student"),
  validate({ params: courseId, body: z.object({ note: z.string().trim().min(1).max(1000) }) }),
  json((req) => s.raiseQuery(req.user, req.params.courseId, req.body.note)));
// IICT office
router.post("/:courseId/approve", authorize("admin"), validate({ params: courseId }), json((req) => s.approve(req.user, req.params.courseId)));
router.post("/:courseId/return", authorize("admin"),
  validate({ params: courseId, body: z.object({ note: z.string().trim().min(1).max(500) }) }),
  json((req) => s.giveBack(req.user, req.params.courseId, req.body.note)));

module.exports = router;
