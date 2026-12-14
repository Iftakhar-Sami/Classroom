const { DataTypes } = require("sequelize");

/* The institute's fixed list of rooms. The IICT office adds and removes
   rooms; the routine template and every class session take their room from
   this list. Labs hold lab classes, classrooms everything else. */
module.exports = (sequelize) =>
  sequelize.define("Room", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    kind: { type: DataTypes.ENUM("classroom", "lab"), allowNull: false, defaultValue: "classroom" },
  }, { tableName: "rooms" });
