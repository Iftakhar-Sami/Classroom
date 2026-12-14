const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define("Enrollment", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    courseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    reg: { type: DataTypes.STRING(10), allowNull: false },
    status: { type: DataTypes.ENUM("active", "dropped"), allowNull: false, defaultValue: "active" },
    joinedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, { tableName: "enrollments", indexes: [{ unique: true, fields: ["course_id", "reg"] }] });
