const app = require("./app");
const config = require("./config");
const { sequelize } = require("./models");
const { ensureAdmin, ensureRooms } = require("./seed/admin");
const { findSchemaProblems } = require("./db/schemaCheck");

(async () => {
  await sequelize.authenticate();
  const problems = await findSchemaProblems(sequelize);
  if (problems.length) {
    console.error("The database was made by an older version of IICT Classroom:");
    for (const p of problems.slice(0, 8)) console.error(`  - ${p}`);
    console.error("Run `npm run db:seed` (demo data) or `npm run db:sync -- --force` (empty tables) in the server folder, then start again.");
    process.exit(1);
  }
  await ensureAdmin();
  await ensureRooms();
  // Students added before automatic enrolment existed get their batch's courses.
  const added = await require("./modules/courses/offerings.service").backfillEnrollments();
  if (added) console.log(`Enrolled students in ${added} missing batch course places.`);
  app.listen(config.port, () => console.log(`IICT Classroom API on http://localhost:${config.port}/api`));
})().catch((err) => {
  console.error("Could not start the server:", err.message);
  process.exit(1);
});
