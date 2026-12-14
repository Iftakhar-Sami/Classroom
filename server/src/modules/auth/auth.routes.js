const router = require("express").Router();
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authenticate } = require("../../middleware/auth");
const schemas = require("./auth.schemas");
const c = require("./auth.controller");

router.post("/login", validate({ body: schemas.login }), a(c.login));
router.post("/activate", validate({ body: schemas.activate }), a(c.activate));
router.post("/change-password", authenticate, validate({ body: schemas.changePassword }), a(c.changePassword));
router.get("/me", authenticate, a(c.me));

module.exports = router;
