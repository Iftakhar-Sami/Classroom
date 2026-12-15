const router = require("express").Router();
const { authenticate, requirePasswordChanged } = require("./middleware/auth");
const { students, batches } = require("./modules/students/students.routes");
const { courses, contents } = require("./modules/courses/courses.routes");
const { assignments, submissions } = require("./modules/assignments/assignments.routes");

// Used by the host's health check: answers once the database is reachable.
router.get("/health", async (_req, res) => {
  try {
    await require("./models").sequelize.query("SELECT 1");
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false, error: "Database not reachable." });
  }
});
router.use("/auth", require("./modules/auth/auth.routes"));

// Everything below needs a signed-in account with a non-temporary password.
router.use(authenticate, requirePasswordChanged);
router.use("/teachers", require("./modules/teachers/teachers.routes"));
router.use("/students", students);
router.use("/batches", batches);
router.use("/semesters", require("./modules/semesters/semesters.routes"));
router.use("/catalog", require("./modules/catalog/catalog.routes"));
router.use("/rooms", require("./modules/rooms/rooms.routes").router);
router.use("/courses", courses);
router.use("/contents", contents);
router.use("/enrollments", require("./modules/enrollments/enrollments.routes"));
router.use("/routine", require("./modules/routine/routine.routes"));
router.use("/announcements", require("./modules/announcements/announcements.routes"));
router.use("/assignments", assignments);
router.use("/submissions", submissions);
router.use("/attendance", require("./modules/attendance/attendance.routes"));
router.use("/grades", require("./modules/grades/grades.routes"));

module.exports = router;
