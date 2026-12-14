const { DataTypes } = require("sequelize");

module.exports = (sequelize) =>
  sequelize.define("Content", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    courseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    title: { type: DataTypes.STRING(160), allowNull: false },
    body: { type: DataTypes.TEXT, allowNull: false },
    attachment: { type: DataTypes.STRING(255), allowNull: true },
    filePath: { type: DataTypes.STRING(255), allowNull: true },
    published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  }, { tableName: "contents" });
