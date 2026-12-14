/* Compares the database tables with the models on start-up, so a database
   left over from an older version gives one clear message instead of
   "Unknown column" errors on every request. */
async function findSchemaProblems(sequelize) {
  const qi = sequelize.getQueryInterface();
  const problems = [];
  for (const model of Object.values(sequelize.models)) {
    const table = model.getTableName();
    let columns;
    try {
      columns = await qi.describeTable(table);
    } catch {
      problems.push(`table ${table} is missing`);
      continue;
    }
    const missing = Object.values(model.rawAttributes).map((a) => a.field).filter((f) => !(f in columns));
    if (missing.length) problems.push(`${table} is missing ${missing.join(", ")}`);
  }
  return problems;
}

module.exports = { findSchemaProblems };
