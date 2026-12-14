const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define("Submission", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    assignmentId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    reg: { type: DataTypes.STRING(10), allowNull: false },
    file: { type: DataTypes.STRING(255), allowNull: false },
    filePath: { type: DataTypes.STRING(255), allowNull: true },
    comment: { type: DataTypes.TEXT, allowNull: false },
    submittedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    late: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    mark: { type: DataTypes.DECIMAL(5, 1), allowNull: true },
    feedback: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "submissions", indexes: [{ unique: true, fields: ["assignment_id", "reg"] }] });
