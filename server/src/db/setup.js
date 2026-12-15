/* Gets a database ready on start-up, so a new deployment needs no manual
   step:
   - an empty database gets its tables, the IICT office (admin) account from
     ADMIN_EMAIL / ADMIN_PASSWORD, the room list and the programme's course
     list. No demo accounts. With DEMO_DATA=true it gets the full demo
     instead (demo passwords, for showing the app only);
   - an existing database is checked against the models, and gets the course
     list only if it has none yet.
   Also runs as `npm run db:setup`. */
const config = require("../config");
const { sequelize, CatalogCourse } = require("../models");
const { ensureAdmin, ensureRooms } = require("../seed/admin");
const { findSchemaProblems } = require("./schemaCheck");
const { catalog } = require("../seed/catalog");

/* Hosted MySQL (TiDB Cloud …) starts with an empty server: create the
   database named in the settings when it doesn't exist yet. */
async function connectOrCreate(log) {
  try {
    await sequelize.authenticate();
  } catch (err) {
    if (err.parent?.code !== "ER_BAD_DB_ERROR") throw err;
    const { Sequelize } = require("sequelize");
    const server = new Sequelize("", config.db.user, config.db.password, { ...sequelize.options, database: undefined });
    await server.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.name.replace(/`/g, "")}\``);
    await server.close();
    log(`Created the database ${config.db.name}.`);
    await sequelize.authenticate();
  }
}

async function prepareDatabase({ log = console.log } = {}) {
  await connectOrCreate(log);
  const tables = await sequelize.getQueryInterface().showAllTables();
  if (tables.length === 0) {
    if (config.demoData) {
      log("Empty database: loading the demo data (DEMO_DATA=true).");
      await require("../seed/seed").seed({ log });
      return { created: true, demo: true };
    }
    log("Empty database: creating the tables, the office account, rooms and the course list.");
    await sequelize.sync();
  } else {
    let problems = await findSchemaProblems(sequelize);
    // Tables added by a newer version (and nothing else) are simply created.
    if (problems.length && problems.every((p) => /^table \S+ is missing$/.test(p))) {
      await sequelize.sync();
      log(`Created new tables: ${problems.map((p) => p.split(" ")[1]).join(", ")}.`);
      problems = await findSchemaProblems(sequelize);
    }
    if (problems.length) {
      const err = new Error(
        "The database was made by an older version of IICT Classroom:\n"
        + problems.slice(0, 8).map((p) => `  - ${p}`).join("\n")
        + "\nRun `npm run catalog:load -- --apply` (keeps data) or `npm run db:seed` (demo data, wipes it) in the server folder, then start again.",
      );
      err.schema = true;
      throw err;
    }
  }
  // DEMO_DATA=true on a database that has no real records yet (no
  // semesters, batches or students, e.g. one set up without the demo):
  // replace it with the demo. A database with real records is never wiped.
  if (config.demoData) {
    const { Semester, Batch, Student } = require("../models");
    const used = (await Promise.all([Semester.count(), Batch.count(), Student.count()])).reduce((a, b) => a + b, 0);
    if (!used) {
      log("DEMO_DATA=true and the database has no semesters, batches or students yet: loading the demo data.");
      await require("../seed/seed").seed({ log });
      return { created: false, demo: true };
    }
  }
  const [, , catalogCount] = await Promise.all([ensureAdmin(), ensureRooms(), CatalogCourse.count()]);
  if (!catalogCount) {
    await CatalogCourse.bulkCreate(catalog);
    log(`Loaded the course list (${catalog.length} courses).`);
  }
  return { created: tables.length === 0, demo: false };
}

if (require.main === module) {
  prepareDatabase()
    .then(() => { console.log("Database ready."); return sequelize.close(); })
    .catch((err) => { console.error(err.message); process.exit(1); });
}
module.exports = { prepareDatabase };
