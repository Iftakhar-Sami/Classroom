const sequelize = require("../db/sequelize");

const names = [
  "User", "Batch", "Student", "Semester", "SemesterBatch", "CatalogCourse", "Course", "Enrollment", "JoinRequest",
  "Room", "ClassSession", "RoutineHide", "Content", "Announcement", "Assignment", "Submission",
  "AttendanceDate", "AttendanceMark", "GradeReport", "GradeMark", "GradeQuery", "ReportEvent", "StoredFile",
];
const db = {};
for (const n of names) db[n] = require(`./${n}`)(sequelize);

const {
  User, Batch, Student, Semester, SemesterBatch, CatalogCourse, Course, Enrollment, JoinRequest, ClassSession, RoutineHide,
  Content, Announcement, Assignment, Submission, AttendanceDate, AttendanceMark, GradeReport, GradeMark, GradeQuery, ReportEvent,
} = db;
const cascade = { onDelete: "CASCADE", onUpdate: "CASCADE" };

// Roster
Batch.hasMany(Student, { foreignKey: "batchId", as: "students" });
Student.belongsTo(Batch, { foreignKey: "batchId", as: "batch" });
Student.hasOne(User, { foreignKey: "studentReg", sourceKey: "reg", as: "account", constraints: false });
User.belongsTo(Student, { foreignKey: "studentReg", targetKey: "reg", as: "student", constraints: false });

// Semesters, batches and the course catalog
Semester.hasMany(SemesterBatch, { foreignKey: "semesterId", as: "batchLevels", ...cascade });
SemesterBatch.belongsTo(Semester, { foreignKey: "semesterId", as: "semester" });
Batch.hasMany(SemesterBatch, { foreignKey: "batchId", as: "semesterLevels", ...cascade });
SemesterBatch.belongsTo(Batch, { foreignKey: "batchId", as: "batch" });
CatalogCourse.hasMany(Course, { foreignKey: "catalogCourseId", as: "offerings", onDelete: "SET NULL" });
Course.belongsTo(CatalogCourse, { foreignKey: "catalogCourseId", as: "catalogCourse" });

// Course offerings
Semester.hasMany(Course, { foreignKey: "semesterId", as: "courses" });
Course.belongsTo(Semester, { foreignKey: "semesterId", as: "semester" });
Batch.hasMany(Course, { foreignKey: "batchId", as: "courses" });
Course.belongsTo(Batch, { foreignKey: "batchId", as: "batch" });
User.hasMany(Course, { foreignKey: "teacherId", as: "courses", onDelete: "SET NULL" });
Course.belongsTo(User, { foreignKey: "teacherId", as: "teacher" });

Course.hasMany(Enrollment, { foreignKey: "courseId", as: "enrollments", ...cascade });
Enrollment.belongsTo(Course, { foreignKey: "courseId", as: "course" });
Enrollment.belongsTo(Student, { foreignKey: "reg", targetKey: "reg", as: "student", ...cascade });

Course.hasMany(JoinRequest, { foreignKey: "courseId", as: "joinRequests", ...cascade });
JoinRequest.belongsTo(Course, { foreignKey: "courseId", as: "course" });

// Routine
Course.hasMany(ClassSession, { foreignKey: "courseId", as: "sessions", ...cascade });
ClassSession.belongsTo(Course, { foreignKey: "courseId", as: "course" });
ClassSession.belongsTo(User, { foreignKey: "createdById", as: "createdBy" });
ClassSession.hasMany(RoutineHide, { foreignKey: "sessionId", as: "hides", ...cascade });
User.hasMany(RoutineHide, { foreignKey: "userId", as: "routineHides", ...cascade });

// Course material and notices
Course.hasMany(Content, { foreignKey: "courseId", as: "contents", ...cascade });
Content.belongsTo(Course, { foreignKey: "courseId", as: "course" });
Course.hasMany(Announcement, { foreignKey: "courseId", as: "announcements", ...cascade });
Announcement.belongsTo(Course, { foreignKey: "courseId", as: "course" });
Announcement.belongsTo(User, { foreignKey: "authorId", as: "author", ...cascade });

// Assignments
Course.hasMany(Assignment, { foreignKey: "courseId", as: "assignments", ...cascade });
Assignment.belongsTo(Course, { foreignKey: "courseId", as: "course" });
Assignment.belongsTo(User, { foreignKey: "createdById", as: "createdBy" });
Assignment.hasMany(Submission, { foreignKey: "assignmentId", as: "submissions", ...cascade });
Submission.belongsTo(Assignment, { foreignKey: "assignmentId", as: "assignment" });

// Attendance
Course.hasMany(AttendanceDate, { foreignKey: "courseId", as: "attendanceDates", ...cascade });
AttendanceDate.belongsTo(Course, { foreignKey: "courseId", as: "course" });
AttendanceDate.hasMany(AttendanceMark, { foreignKey: "attendanceDateId", as: "marks", ...cascade });
AttendanceMark.belongsTo(AttendanceDate, { foreignKey: "attendanceDateId", as: "attendanceDate" });

// Grades
Course.hasOne(GradeReport, { foreignKey: "courseId", as: "gradeReport", ...cascade });
GradeReport.belongsTo(Course, { foreignKey: "courseId", as: "course" });
GradeReport.hasMany(GradeMark, { foreignKey: "reportId", as: "marks", ...cascade });
GradeReport.hasMany(GradeQuery, { foreignKey: "reportId", as: "queries", ...cascade });
GradeReport.hasMany(ReportEvent, { foreignKey: "reportId", as: "events", ...cascade });

db.sequelize = sequelize;
module.exports = db;
