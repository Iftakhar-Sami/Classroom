const { DataTypes } = require("sequelize");

/* The IICT roster. The registration number is the first 10 digits of the
   student's university email, so it doubles as the primary key. */
module.exports = (sequelize) =>
  sequelize.define("Student", {
    reg: { type: DataTypes.STRING(10), primaryKey: true, validate: { is: /^\d{10}$/ } },
    name: { type: DataTypes.STRING(120), allowNull: false },
    batchId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" },
  }, { tableName: "students" });
