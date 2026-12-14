const { DataTypes } = require("sequelize");

/* One table for every account that can sign in. Teachers are opened by the
   admin (the server generates their first password); students activate their own
   account with their university email, which links them to the roster. */
module.exports = (sequelize) =>
  sequelize.define("User", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    email: { type: DataTypes.STRING(160), allowNull: false, unique: true, validate: { isEmail: true } },
    passwordHash: { type: DataTypes.STRING(100), allowNull: false },
    role: { type: DataTypes.ENUM("admin", "teacher", "student"), allowNull: false },
    status: { type: DataTypes.ENUM("active", "suspended"), allowNull: false, defaultValue: "active" },
    mustChangePassword: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    designation: { type: DataTypes.STRING(60), allowNull: true },
    studentReg: { type: DataTypes.STRING(10), allowNull: true, unique: true },
    lastLoginAt: { type: DataTypes.DATE, allowNull: true },
  }, {
    tableName: "users",
    defaultScope: { attributes: { exclude: ["passwordHash"] } },
    scopes: { withPassword: { attributes: { include: ["passwordHash"] } } },
  });
