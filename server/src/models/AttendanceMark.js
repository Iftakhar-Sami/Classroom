const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define("AttendanceMark", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    attendanceDateId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    reg: { type: DataTypes.STRING(10), allowNull: false },
    present: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  }, { tableName: "attendance_marks", indexes: [{ unique: true, fields: ["attendance_date_id", "reg"] }] });
