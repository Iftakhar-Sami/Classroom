const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define("Assignment", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    courseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    createdById: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    instructions: { type: DataTypes.TEXT, allowNull: false },
    due: { type: DataTypes.DATE, allowNull: false },
    total: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 10 },
    allowLate: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    attachment: { type: DataTypes.STRING(255), allowNull: true },
    filePath: { type: DataTypes.STRING(255), allowNull: true },
    marksPublished: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  }, { tableName: "assignments" });
