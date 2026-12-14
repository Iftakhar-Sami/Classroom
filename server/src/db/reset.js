/* Drops every table in the database, including tables left over from older
   versions of the app (for example course_rosters, or announcements with a
   foreign key to assignments), then recreates the tables from the models.
   Foreign key checks are switched off on one connection while dropping, so
   the order of the tables doesn't matter. */
async function resetSchema(sequelize) {
  const qi = sequelize.getQueryInterface();
  const tables = (await qi.showAllTables()).map((t) => (typeof t === "string" ? t : t.tableName));
  if (tables.length) {
    await sequelize.transaction(async (transaction) => {
      await sequelize.query("SET FOREIGN_KEY_CHECKS = 0", { transaction });
      try {
        await sequelize.query(`DROP TABLE IF EXISTS ${tables.map((t) => `\`${t.replace(/`/g, "``")}\``).join(", ")}`, { transaction });
      } finally {
        await sequelize.query("SET FOREIGN_KEY_CHECKS = 1", { transaction });
      }
    });
  }
  await sequelize.sync();
}

module.exports = { resetSchema };
