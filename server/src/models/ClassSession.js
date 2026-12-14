const { DataTypes } = require("sequelize");

/* A weekly class slot. The admin's sessions form the main IICT routine;
   a teacher's own additions are extras (isExtra) that only that teacher
   and the course's students see. */
module.exports = (sequelize) =>
  sequelize.define("ClassSession", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    courseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    createdById: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    isExtra: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    day: { type: DataTypes.ENUM("Sun", "Mon", "Tue", "Wed", "Thu", "Fri"), allowNull: false },
    start: { type: DataTypes.STRING(5), allowNull: false },
    end: { type: DataTypes.STRING(5), allowNull: false },
    room: { type: DataTypes.STRING(60), allowNull: false },
    cancelled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    cancelReason: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
  }, { tableName: "class_sessions" });
