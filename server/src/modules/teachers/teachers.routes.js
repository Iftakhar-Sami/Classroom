const router = require("express").Router();
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authorize } = require("../../middleware/auth");
const schemas = require("./teachers.schemas");
const c = require("./teachers.controller");

router.use(authorize("admin"));
router.get("/", a(c.list));
router.post("/", validate({ body: schemas.create }), a(c.create));
router.patch("/:id", validate({ params: schemas.id, body: schemas.update }), a(c.update));
router.post("/:id/password", validate({ params: schemas.id }), a(c.regeneratePassword));
router.delete("/:id", validate({ params: schemas.id }), a(c.remove));

module.exports = router;
