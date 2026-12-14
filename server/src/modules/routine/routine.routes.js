const router = require("express").Router();
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authorize } = require("../../middleware/auth");
const schemas = require("./routine.schemas");
const c = require("./routine.controller");

const staff = authorize("admin", "teacher");
router.get("/", a(c.view));
router.post("/generate", authorize("admin"), a(c.generate));
router.post("/publish", authorize("admin"), a(c.publish));
router.get("/pdf", authorize("admin"), a(c.pdf));
router.post("/check", staff, validate({ body: schemas.check }), a(c.check));
router.post("/sessions", staff, validate({ body: schemas.create }), a(c.create));
router.put("/sessions/:id", staff, validate({ params: schemas.id, body: schemas.update }), a(c.update));
router.delete("/sessions/:id", staff, validate({ params: schemas.id }), a(c.remove));
router.post("/sessions/:id/cancel", staff, validate({ params: schemas.id, body: schemas.cancel }), a(c.cancel));
router.post("/sessions/:id/reinstate", staff, validate({ params: schemas.id }), a(c.reinstate));
router.put("/sessions/:id/hide", authorize("student"), validate({ params: schemas.id }), a(c.hide));
router.delete("/sessions/:id/hide", authorize("student"), validate({ params: schemas.id }), a(c.unhide));

module.exports = router;
