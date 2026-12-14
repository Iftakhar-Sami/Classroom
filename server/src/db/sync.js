/* Creates or updates the tables from the models. For production use
   migrations instead of alter; this is the quick way for development. */
const { sequelize } = require("../models");
const { resetSchema } = require("./reset");

(async () => {
  const force = process.argv.includes("--force");
  if (force) await resetSchema(sequelize);
  else await sequelize.sync({ alter: true });
  console.log(`Database synced${force ? " (all tables recreated)" : ""}.`);
  await sequelize.close();
})().catch((err) => { console.error(err); process.exit(1); });
