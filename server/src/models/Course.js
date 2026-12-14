const { DataTypes } = require("sequelize");

/* A catalog course offered to one batch in one academic semester. Code,
   title and credits are copied from the catalog so past records stay as
   they were if the catalog changes later. */
module.exports = (sequelize) =>
  sequelize.define("Course", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    semesterId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    batchId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    catalogCourseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    level: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 1 },
    teacherId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    code: { type: DataTypes.STRING(20), allowNull: false },
    title: { type: DataTypes.STRING(120), allowNull: false },
    kind: { type: DataTypes.ENUM("theory", "lab", "project", "internship"), allowNull: false, defaultValue: "theory" },
    credits: { type: DataTypes.DECIMAL(3, 1), allowNull: false, defaultValue: 3 },
    colorIndex: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
  }, { tableName: "courses", indexes: [{ unique: true, fields: ["semester_id", "batch_id", "catalog_course_id"] }] });
