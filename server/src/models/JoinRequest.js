const { DataTypes } = require("sequelize");

/* A student asks to join a course; the course teacher approves or declines. */
module.exports = (sequelize) =>
  sequelize.define("JoinRequest", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    courseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    reg: { type: DataTypes.STRING(10), allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    status: { type: DataTypes.ENUM("pending", "approved", "declined"), allowNull: false, defaultValue: "pending" },
    decidedById: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    decidedAt: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: "join_requests" });
