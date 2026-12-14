const { DataTypes } = require("sequelize");

/* One continuous-assessment report per course:
   draft → published (students see marks, may raise a query)
   → submitted (final report with attendance sent to the IICT office)
   → approved, or returned to the teacher with a note.
   The teacher can reopen a sent or approved report to edit it again.
   midtermMethod decides how Midterm 1 and 2 (each out of 20) become the
   midterm mark: the best of the two, their average, or a weighted mix where
   bestWeight % goes to the better one (50–100). */
module.exports = (sequelize) =>
  sequelize.define("GradeReport", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    courseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
    status: { type: DataTypes.ENUM("draft", "published", "returned", "submitted", "approved"), allowNull: false, defaultValue: "draft" },
    returnNote: { type: DataTypes.STRING(500), allowNull: false, defaultValue: "" },
    midtermMethod: { type: DataTypes.ENUM("best", "average", "weighted"), allowNull: false, defaultValue: "best" },
    bestWeight: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 60, validate: { min: 50, max: 100 } },
  }, { tableName: "grade_reports" });
