const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define("GradeQuery", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    reportId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    reg: { type: DataTypes.STRING(10), allowNull: false },
    state: { type: DataTypes.ENUM("query", "answered"), allowNull: false, defaultValue: "query" },
    note: { type: DataTypes.STRING(1000), allowNull: false },
    reply: { type: DataTypes.STRING(1000), allowNull: true },
  }, { tableName: "grade_queries", indexes: [{ unique: true, fields: ["report_id", "reg"] }] });
