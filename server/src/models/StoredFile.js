const { DataTypes } = require("sequelize");

/* Copies of uploaded files and routine PDFs, kept in the database when
   FILES_IN_DB=true (hosts whose disk is wiped on every restart, like
   Render's free plan). A file is split into pieces of 512 KB so every row
   stays small, which TiDB and other hosted MySQL services require. */
module.exports = (sequelize) =>
  sequelize.define("StoredFile", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    part: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    data: { type: DataTypes.BLOB("medium"), allowNull: false },
  }, { tableName: "stored_files", indexes: [{ unique: true, fields: ["name", "part"] }] });
