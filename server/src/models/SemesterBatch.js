const { DataTypes } = require("sequelize");

/* Which level (1st–8th semester) each batch was in during an academic
   semester. Kept so earlier semesters can still show their batches after
   the batches have moved on. */
module.exports = (sequelize) =>
  sequelize.define("SemesterBatch", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    semesterId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    batchId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    level: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
  }, { tableName: "semester_batches", indexes: [{ unique: true, fields: ["semester_id", "batch_id"] }] });
