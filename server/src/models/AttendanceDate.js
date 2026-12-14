const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define("AttendanceDate", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    courseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
  }, { tableName: "attendance_dates", indexes: [{ unique: true, fields: ["course_id", "date"] }] });
