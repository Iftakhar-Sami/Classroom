const { DataTypes } = require("sequelize");

/* The fixed course list of the programme, one list per semester level
   (1st–8th). Courses here have no teacher: each academic semester the
   courses of a level are offered to the batch that is at that level, and
   the IICT office assigns a teacher to each offering from the routine page.
   The 8th semester is the 18-credit internship plus the viva voce.
   A code may repeat with a different title (SWE06** Option / Option Lab). */
module.exports = (sequelize) =>
  sequelize.define("CatalogCourse", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    level: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, validate: { min: 1, max: 8 } },
    code: { type: DataTypes.STRING(20), allowNull: false },
    title: { type: DataTypes.STRING(120), allowNull: false },
    credits: { type: DataTypes.DECIMAL(3, 1), allowNull: false, defaultValue: 3 },
    kind: { type: DataTypes.ENUM("theory", "lab", "project", "internship"), allowNull: false, defaultValue: "theory" },
  }, { tableName: "catalog_courses", indexes: [{ unique: true, fields: ["code", "title"], name: "catalog_courses_code_title" }] });
