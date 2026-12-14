const { Sequelize } = require("sequelize");
const config = require("../config");

const sequelize = new Sequelize(config.db.name, config.db.user, config.db.password, {
  host: config.db.host,
  port: config.db.port,
  dialect: "mysql",
  logging: config.db.logging ? console.log : false,
  define: { underscored: true, timestamps: true },
  timezone: "+06:00",
  dialectOptions: config.db.allowPublicKeyRetrieval ? { allowPublicKeyRetrieval: true } : {},
});

module.exports = sequelize;
