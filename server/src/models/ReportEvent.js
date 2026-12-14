const { DataTypes } = require("sequelize");

/* Audit trail shown as the report's history. */
module.exports = (sequelize) =>
  sequelize.define("ReportEvent", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    reportId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    actorId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    text: { type: DataTypes.STRING(500), allowNull: false },
  }, { tableName: "report_events", updatedAt: false });
