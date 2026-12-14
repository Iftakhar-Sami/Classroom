const { DataTypes } = require("sequelize");

/* An intake of students. currentLevel is the semester (1st–8th) the batch is
   in during the active academic semester. It moves up by one each time a new
   semester starts; a batch that finished the 8th semester graduates. */
module.exports = (sequelize) =>
  sequelize.define("Batch", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(40), allowNull: false, unique: true },
    session: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "" },
    currentLevel: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 1, validate: { min: 1, max: 8 } },
    status: { type: DataTypes.ENUM("active", "graduated"), allowNull: false, defaultValue: "active" },
  }, { tableName: "batches" });
