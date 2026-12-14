/* Loads the programme's course list (src/seed/catalog.js) into an existing
   database without wiping it.

     npm run catalog:load            shows what would change, changes nothing
     npm run catalog:load -- --apply makes the changes

   It first brings the tables up to date (the "project" course kind, a course
   code may repeat with a different title, the notice audience column). Then:
   - courses in the list but not in the database are added, and offered in
     the running semester to the batch at that level (its students are
     enrolled automatically);
   - courses in both get the list's level, credits and kind;
   - courses no longer in the list are removed. Their running-semester
     offerings are dropped unless already in use (attendance, assignments,
     contents, marks or an approved join), and earlier semesters keep every
     record.
   Regenerate the routine afterwards (Routine → Regenerate). */
const { QueryTypes } = require("sequelize");
const { sequelize, CatalogCourse, Course } = require("../models");
const { activeSemester } = require("../modules/shared/access");
const { addToCatalog, removeFromCatalog } = require("../modules/catalog/catalog.service");
const { catalog } = require("./catalog");

const KINDS = "ENUM('theory','lab','project','internship') NOT NULL DEFAULT 'theory'";

async function upgradeSchema(log) {
  const q = (sql) => sequelize.query(sql);
  for (const table of ["catalog_courses", "courses"]) {
    const [col] = await sequelize.query(`SHOW COLUMNS FROM ${table} LIKE 'kind'`, { type: QueryTypes.SELECT });
    if (col && !String(col.Type).includes("'project'")) { await q(`ALTER TABLE ${table} MODIFY kind ${KINDS}`); log(`- ${table}.kind now allows "project"`); }
  }
  const idx = await sequelize.query("SHOW INDEX FROM catalog_courses", { type: QueryTypes.SELECT });
  const byKey = {};
  for (const i of idx) (byKey[i.Key_name] ||= []).push(i);
  for (const [name, cols] of Object.entries(byKey)) {
    if (name !== "PRIMARY" && Number(cols[0].Non_unique) === 0 && cols.length === 1 && cols[0].Column_name === "code") {
      await q(`ALTER TABLE catalog_courses DROP INDEX \`${name}\``); log("- course codes may now repeat with a different title");
    }
  }
  if (!byKey.catalog_courses_code_title) await q("ALTER TABLE catalog_courses ADD UNIQUE INDEX catalog_courses_code_title (code, title)");
  const [aud] = await sequelize.query("SHOW COLUMNS FROM announcements LIKE 'audience'", { type: QueryTypes.SELECT });
  if (!aud) { await q("ALTER TABLE announcements ADD COLUMN audience ENUM('all','teachers','students') NOT NULL DEFAULT 'all'"); log("- notices got the audience column"); }
}

async function loadCatalog({ apply = false, log = console.log } = {}) {
  if (apply) await upgradeSchema(log);
  const key = (c) => `${c.code}\u0000${c.title}`;
  const wanted = new Map(catalog.map((c) => [key(c), c]));
  const current = await CatalogCourse.findAll({ order: [["level", "ASC"], ["id", "ASC"]] });
  const have = new Map(current.map((c) => [key(c), c]));

  const add = catalog.filter((c) => !have.has(key(c)));
  const change = current.filter((c) => {
    const w = wanted.get(key(c));
    return w && (w.level !== c.level || Number(w.credits) !== Number(c.credits) || w.kind !== c.kind);
  });
  const drop = current.filter((c) => !wanted.has(key(c)));

  log(`Course list: ${catalog.length} courses. In the database: ${current.length}.`);
  log(`  add ${add.length}, update ${change.length}, remove ${drop.length}`);
  for (const c of drop) log(`  - remove ${c.code} ${c.title} (${c.level})`);
  for (const c of change) log(`  ~ update ${c.code} ${c.title}`);
  for (const c of add) log(`  + add ${c.code} ${c.title} (${c.level})`);
  if (!apply) {
    log("\nNothing changed. Run `npm run catalog:load -- --apply` to make these changes.");
    return { add: add.length, update: change.length, remove: drop.length, kept: 0, applied: false };
  }

  let kept = 0;
  await sequelize.transaction(async (t) => {
    const sem = await activeSemester({ transaction: t });
    for (const c of drop) kept += await removeFromCatalog(c, t);
    for (const c of change) {
      const w = wanted.get(key(c));
      await c.update({ level: w.level, credits: w.credits, kind: w.kind }, { transaction: t });
      if (sem) await Course.update({ credits: w.credits, kind: w.kind }, { where: { semesterId: sem.id, catalogCourseId: c.id }, transaction: t });
    }
    for (const c of add) await addToCatalog(c, t);
  });
  log(`\nDone.${kept ? ` ${kept} running-semester offering(s) of removed courses were kept because they are already in use.` : ""}`);
  log("Regenerate the routine (Routine → Regenerate) so it uses the new courses.");
  return { add: add.length, update: change.length, remove: drop.length, kept, applied: true };
}

if (require.main === module) {
  loadCatalog({ apply: process.argv.includes("--apply") })
    .then(() => sequelize.close())
    .catch((err) => { console.error(err); process.exit(1); });
}
module.exports = { loadCatalog, upgradeSchema };
