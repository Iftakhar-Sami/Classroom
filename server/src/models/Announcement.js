const { DataTypes } = require("sequelize");

/* courseId null = institute-wide notice; the office picks its audience
   (everybody, teachers or students). isOffice marks posts by the IICT
   office (admin) so the UI can show the small "IICT office" tag.
   Assignments are not posted here; they live on the Assignments page. */
module.exports = (sequelize) =>
  sequelize.define("Announcement", {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    authorId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    isOffice: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    courseId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    // Who an institute-wide office notice is for.
    audience: { type: DataTypes.ENUM("all", "teachers", "students"), allowNull: false, defaultValue: "all" },
    category: { type: DataTypes.ENUM("notice", "exam", "results", "event", "routine"), allowNull: false, defaultValue: "notice" },
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    attachment: { type: DataTypes.STRING(255), allowNull: true },
    filePath: { type: DataTypes.STRING(255), allowNull: true },
    due: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: "announcements" });
