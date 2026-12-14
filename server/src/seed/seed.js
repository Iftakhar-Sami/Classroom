/* Recreates every table and loads the demo data.
   Demo sign-ins: admin from .env (admin@iict.edu / Admin@123),
   teachers Teacher@123 (Mahmudul must change it), students Student@123. */
const models = require("../models");
const { hash } = require("../modules/auth/auth.service");
const { ensureAdmin, ensureRooms } = require("./admin");
const { studentEmail } = require("../utils/studentEmail");
const { snapshotBatch, ensureOfferings, backfillEnrollments } = require("../modules/courses/offerings.service");
const routine = require("../modules/routine/routine.service");
const data = require("./data");
const { resetSchema } = require("../db/reset");

const {
  sequelize, User, Batch, Student, Semester, CatalogCourse, Course, Enrollment, JoinRequest, ClassSession, Content,
  Announcement, Assignment, Submission, AttendanceDate, AttendanceMark, GradeReport, GradeMark, GradeQuery, ReportEvent,
} = models;

/* Stable pseudo-random numbers so every reseed gives the same marks. */
const rand = (seed) => { let x = 0; for (const ch of seed) x = (x * 31 + ch.charCodeAt(0)) % 9973; return x; };

async function seed({ log = console.log } = {}) {
  await resetSchema(sequelize);
  const admin = await ensureAdmin();
  await ensureRooms();

  for (const c of data.catalog) await CatalogCourse.create(c);

  const batch = {};
  for (const [name, session, level, status] of data.batches) batch[name] = (await Batch.create({ name, session, currentLevel: level, status })).id;
  await Student.bulkCreate(data.students.map(([reg, name, b, status = "active"]) => ({ reg, name, batchId: batch[b], status })));

  const studentPw = await hash("Student@123");
  for (const reg of data.studentAccounts) {
    const st = await Student.findByPk(reg);
    await User.create({ name: st.name, email: studentEmail(reg), role: "student", studentReg: reg, passwordHash: studentPw });
  }

  const teacherPw = await hash("Teacher@123");
  const user = { admin: admin.id };
  for (const t of data.teachers) {
    user[t.key] = (await User.create({ ...t, role: "teacher", passwordHash: teacherPw, mustChangePassword: !!t.mustChangePassword })).id;
  }

  // Semesters, the level of each batch in them, and their course offerings.
  const sem = {};
  const course = {}; // "fall26:SWE 311" → id
  for (const s of data.semesters) {
    const row = await Semester.create({ ...s, routinePublishedAt: s.routineStatus === "published" ? new Date(`${s.startLabel} 10`) : null });
    sem[s.key] = row.id;
    for (const [bName, level] of Object.entries(data.levels[s.key])) {
      await snapshotBatch(row.id, batch[bName], level);
      await ensureOfferings(row.id, batch[bName], level);
    }
    for (const c of await Course.findAll({ where: { semesterId: row.id } })) {
      course[`${s.key}:${c.code}`] = c.id;
      const t = data.assign[s.key][c.code];
      if (t) await c.update({ teacherId: user[t] });
    }
  }

  // Enrollments: each batch's active students in each of its courses, then
  // marks and attendance (hand-written for some courses, generated for
  // finished ones so earlier semesters have real results).
  for (const [key, id] of Object.entries(course)) {
    const [semKey, code] = key.split(":");
    const c = await Course.findByPk(id);
    if (c.kind === "internship" && semKey !== "spr26") continue;
    const regs = (await Student.findAll({ where: { batchId: c.batchId, status: "active" }, order: [["reg", "ASC"]] })).map((s) => s.reg);
    // Offering a course already enrolled the batch; rewrite with the term's start date.
    await Enrollment.destroy({ where: { courseId: id } });
    await Enrollment.bulkCreate(regs.map((reg) => ({ courseId: id, reg, status: "active", joinedAt: new Date(semKey === "spr26" ? "2026-01-05" : "2026-07-03") })));

    const detail = data.courseData[key] || {};
    for (const x of detail.contents || []) await Content.create({ courseId: id, body: "", ...x });

    const report = await GradeReport.findOne({ where: { courseId: id } });
    if (detail.report) {
      await report.update({ status: detail.report.status, midtermMethod: detail.report.method || "best", bestWeight: detail.report.bestWeight || 60 });
      // Hand-written marks for the demo students; the rest of the class gets
      // generated ones unless the teacher is still drafting.
      const marks = { ...detail.report.marks };
      if (detail.report.status !== "draft") for (const reg of regs) if (!marks[reg]) { const r = rand(reg + code); marks[reg] = [9 + (r % 11), 8 + ((r >> 3) % 12), 5 + (r % 6)]; }
      await GradeMark.bulkCreate(Object.entries(marks).filter(([reg]) => regs.includes(reg)).map(([reg, [midterm1, midterm2, evaluation]]) => ({ reportId: report.id, reg, midterm1, midterm2, evaluation })));
      for (const [reg, note] of Object.entries(detail.report.queries || {})) await GradeQuery.create({ reportId: report.id, reg, note });
      // History entries a day or so apart, ending a few hours ago.
      const evs = detail.report.events || [];
      for (const [i, text] of evs.entries()) await ReportEvent.create({ reportId: report.id, text, createdAt: new Date(Date.now() - ((evs.length - i) * 27 + 3) * 3600000) });
    } else if (semKey === "spr26" && regs.length) {
      await report.update({ status: "approved" });
      await GradeMark.bulkCreate((c.kind === "internship" ? [] : regs).map((reg) => {
        const r = rand(reg + code);
        return { reportId: report.id, reg, midterm1: 10 + (r % 10), midterm2: 9 + ((r >> 3) % 11), evaluation: 5 + (r % 6) };
      }));
      const when = ["2026-06-14T10:20:00", "2026-06-18T15:05:00", "2026-06-24T11:40:00"];
      for (const [i, text] of ["Published to students", "Final report sent to the IICT office", "Approved by the IICT office"].entries()) await ReportEvent.create({ reportId: report.id, text, createdAt: new Date(when[i]) });
    }

    let att = detail.attendance;
    if (!att && semKey === "spr26" && regs.length && c.kind !== "internship" && c.kind !== "project") {
      const dates = ["2026-01-13", "2026-01-20", "2026-01-27", "2026-02-03", "2026-02-10", "2026-02-17"];
      att = { dates, log: Object.fromEntries(regs.map((reg) => [reg, dates.map((_, i) => (rand(reg + code + i) % 7 === 0 ? 0 : 1))])) };
    }
    if (att) {
      // Students not in the hand-written log get a generated record.
      const log = { ...att.log };
      for (const reg of regs) if (!log[reg]) log[reg] = att.dates.map((_, i) => (rand(reg + code + i) % 6 === 0 ? 0 : 1));
      att = { ...att, log };
    }
    for (const [i, date] of (att?.dates || []).entries()) {
      const d = await AttendanceDate.create({ courseId: id, date });
      await AttendanceMark.bulkCreate(Object.entries(att.log).filter(([reg]) => regs.includes(reg)).map(([reg, marks]) => ({ attendanceDateId: d.id, reg, present: !!marks[i] })));
    }
  }

  // Routine: the Fall template, one teacher extra, then publish it (this
  // also posts the routine PDF as an office notice).
  await routine.generateTemplate(sem.fall26, admin.id);
  for (const x of data.extraSessions) {
    await ClassSession.create({ courseId: course[`${x.sem}:${x.code}`], day: x.day, start: x.start, end: x.end, room: x.room, isExtra: true, createdById: user[x.by] });
  }
  const publishedNotice = await routine.publish(admin);
  await Announcement.update({ createdAt: new Date(Date.now() - 72 * 3600000) }, { where: { id: publishedNotice.noticeId } });

  const assignment = {};
  for (const a of data.assignments) {
    const row = await Assignment.create({
      courseId: course[`${a.sem}:${a.course}`], createdById: user[a.by], title: a.title, instructions: a.instructions, due: a.due,
      total: a.total, allowLate: a.allowLate, attachment: a.attachment, marksPublished: a.marksPublished,
    });
    assignment[a.key] = row.id;
    for (const s of a.submissions) {
      await Submission.create({ assignmentId: row.id, reg: s.reg, file: s.file, comment: "", submittedAt: s.at, late: false, mark: s.mark ?? null, feedback: s.feedback ?? null });
    }
  }

  for (const n of data.announcements) {
    await Announcement.create({
      authorId: user[n.from], isOffice: n.from === "admin", courseId: n.course ? course[`fall26:${n.course}`] : null,
      audience: n.audience || "all", category: n.category, title: n.title, description: n.description, due: n.due || null, attachment: n.attachment || null, createdAt: n.at,
    });
  }
  for (const r of data.joinRequests) await JoinRequest.create({ reg: r.reg, name: r.name, courseId: course[`${r.sem}:${r.course}`], createdAt: r.at });

  await backfillEnrollments();
  log("Seeded demo data.");
  return { user, course, assignment, sem, batch };
}

if (require.main === module) {
  seed().then(() => sequelize.close()).catch((err) => { console.error(err); process.exit(1); });
}
module.exports = { seed };
