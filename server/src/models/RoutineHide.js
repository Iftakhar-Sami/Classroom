const { DataTypes } = require("sequelize");

/* Sessions a user chose to hide from their own routine view. */
module.exports = (sequelize) =>
  sequelize.define("RoutineHide", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    sessionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  }, { tableName: "routine_hides", indexes: [{ unique: true, fields: ["user_id", "session_id"] }] });
