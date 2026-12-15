/* Compares the database tables with the models on start-up, so a database
   left over from an older version gives one clear message instead of
   "Unknown column" errors on every request. One query for all tables, so
   start-up stays quick on a far-away database. */
async function findSchemaProblems(sequelize) {
  const rows = await sequelize.query(
    "SELECT TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()",
    { type: sequelize.QueryTypes.SELECT },
  );
  const columns = new Map();
  for (const r of rows) {
    const t = String(r.t).toLowerCase();
    if (!columns.has(t)) columns.set(t, new Set());
    columns.get(t).add(String(r.c).toLowerCase());
  }
  const problems = [];
  for (const model of Object.values(sequelize.models)) {
    const table = model.getTableName();
    const have = columns.get(String(table).toLowerCase());
    if (!have) { problems.push(`table ${table} is missing`); continue; }
    const missing = Object.values(model.rawAttributes).map((a) => a.field).filter((f) => !have.has(f.toLowerCase()));
    if (missing.length) problems.push(`${table} is missing ${missing.join(", ")}`);
  }
  return problems;
}

module.exports = { findSchemaProblems };
