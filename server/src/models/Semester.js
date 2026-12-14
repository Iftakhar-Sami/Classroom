const { DataTypes } = require("sequelize");

/* An academic semester (e.g. Fall 2026). Only one is active. When the next
   one starts, the old one moves to "grading" until its last final report is
   approved, then "completed".
   The routine of a semester is a draft only the IICT office sees until it
   is published; publishing sends it to teachers and students and posts a
   PDF notice. routineChangedAt marks edits made after the last publish. */
module.exports = (sequelize) =>
  sequelize.define("Semester", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    status: { type: DataTypes.ENUM("active", "grading", "completed"), allowNull: false, defaultValue: "active" },
    startLabel: { type: DataTypes.STRING(30), allowNull: false },
    endLabel: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "ongoing" },
    routineStatus: { type: DataTypes.ENUM("draft", "published"), allowNull: false, defaultValue: "draft" },
    routinePublishedAt: { type: DataTypes.DATE, allowNull: true },
    routineChangedAt: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: "semesters" });
