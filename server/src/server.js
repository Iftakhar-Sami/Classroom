const app = require("./app");
const config = require("./config");
const { sequelize } = require("./models");
const { prepareDatabase } = require("./db/setup");

(async () => {
  // Listen at once so the host sees the app start; the API answers
  // "starting up" until the database is ready (loading the demo over a
  // remote database can take a minute).
  app.locals.ready = false;
  await new Promise((resolve) => app.listen(config.port, () => { console.log(`IICT Classroom on port ${config.port} (API at /api)`); resolve(); }));
  await prepareDatabase();
  // Students added before automatic enrolment existed get their batch's courses.
  const added = await require("./modules/courses/offerings.service").backfillEnrollments();
  if (added) console.log(`Enrolled students in ${added} missing batch course places.`);
  app.locals.ready = true;
  console.log("Ready.");
})().catch((err) => {
  console.error("Could not start the server:", err.message);
  if (!err.schema && /ECONNREFUSED|ENOTFOUND|Access denied/.test(err.message)) console.error("Check the database settings (DATABASE_URL or DB_HOST, DB_USER, DB_PASSWORD, DB_NAME).");
  process.exit(1);
});
