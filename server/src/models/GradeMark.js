const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define("GradeMark", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    reportId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    reg: { type: DataTypes.STRING(10), allowNull: false },
    midterm1: { type: DataTypes.DECIMAL(4, 1), allowNull: false, defaultValue: 0, validate: { min: 0, max: 20 } },
    midterm2: { type: DataTypes.DECIMAL(4, 1), allowNull: false, defaultValue: 0, validate: { min: 0, max: 20 } },
    evaluation: { type: DataTypes.DECIMAL(4, 1), allowNull: false, defaultValue: 0, validate: { min: 0, max: 10 } },
  }, { tableName: "grade_marks", indexes: [{ unique: true, fields: ["report_id", "reg"] }] });
