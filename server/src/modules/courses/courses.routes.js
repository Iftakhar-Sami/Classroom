const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const upload = require("../../middleware/upload");
const { authorize } = require("../../middleware/auth");
const schemas = require("./courses.schemas");
const c = require("./courses.controller");

/* Course offerings are created from the catalog when a semester starts (or a
   batch or catalog course is added), so there is no "create course" here. */
const courses = require("express").Router();
courses.get("/", a(c.list));
courses.get("/search", authorize("student"), validate({ query: schemas.search }), a(c.search));
courses.get("/:id", validate({ params: schemas.id }), a(c.get));
courses.put("/:id/teacher", authorize("admin"), validate({ params: schemas.id, body: schemas.teacher }), a(c.setTeacher));
courses.post("/:id/contents", authorize("teacher"), upload.single("file"), validate({ params: schemas.id, body: schemas.content }), a(c.addContent));
courses.post("/:id/contents/publish", authorize("teacher"), validate({ params: schemas.id, body: schemas.publishMany }), a(c.publishMany));

const contents = require("express").Router();
contents.patch("/:id", authorize("teacher"), validate({ params: schemas.id, body: schemas.contentPatch }), a(c.patchContent));
contents.get("/:id/file", validate({ params: schemas.id }), a(c.contentFile));

module.exports = { courses, contents };
