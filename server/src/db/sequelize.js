const fs = require("fs");
const { Sequelize } = require("sequelize");
const config = require("../config");

/* TLS with certificate checks. The CA comes from DB_SSL_CA when given,
   otherwise from the system's trusted list (enough for TiDB Cloud). */
function sslOptions() {
  const ssl = { minVersion: "TLSv1.2", rejectUnauthorized: true };
  const ca = config.db.sslCa;
  if (ca) ssl.ca = ca.includes("BEGIN CERTIFICATE") ? ca.replace(/\\n/g, "\n") : fs.readFileSync(ca, "utf8");
  return ssl;
}

const sequelize = new Sequelize(config.db.name, config.db.user, config.db.password, {
  host: config.db.host,
  port: config.db.port,
  dialect: "mysql",
  logging: config.db.logging ? console.log : false,
  define: { underscored: true, timestamps: true },
  timezone: "+06:00",
  dialectOptions: {
    ...(config.db.allowPublicKeyRetrieval && !config.db.ssl && { allowPublicKeyRetrieval: true }),
    ...(config.db.ssl && { ssl: sslOptions() }),
  },
  pool: { max: 5, min: 0, idle: 10000, acquire: 30000 },
});

module.exports = sequelize;
