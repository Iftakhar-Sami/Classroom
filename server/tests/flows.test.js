const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const PDFDocument = require("pdfkit");
const { api, login, as, signIn, reset, close } = require("./helpers");

let s;
const courses = async (who) => (await who.get("/api/courses")).body;
const fall = async (who, code) => (await courses(who)).find((c) => c.code === code && c.semesterId === 2);
const spring = async (who, code) => (await courses(who)).find((c) => c.code === code && c.semesterId === 1);

before(async () => {
  await reset();
  s = await signIn("admin", "kamal", "nadia", "rafi", "nusrat", "farhan");
});
after(close);

/* ---------- Courses and the catalog ---------- */

test("teachers see their courses of every semester; students only courses they joined", async () => {
  const kamal = await courses(s.kamal);
  assert.ok(kamal.every((c) => c.teacherName === "Dr. Kamal Ahmed"));
  assert.ok(kamal.some((c) => c.semesterId === 1) && kamal.some((c) => c.semesterId === 2), "earlier semesters included");
  const rafi = (await courses(s.rafi)).filter((c) => c.semesterId === 2).map((c) => c.code).sort();
  assert.deepEqual(rafi, ["CSE0612-3113W", "CSE0612-3114W", "SWE0612-3127", "SWE0612-3128", "SWE0612-3130", "SWE0613-3121", "SWE0613-3122", "SWE0619-3123", "SWE0619-3124"]);
  const c = await fall(s.rafi, "SWE0613-3121");
  assert.equal(c.classCode, undefined, "no class codes any more");
  assert.equal(c.roster, undefined, "no course roster any more");
  assert.ok(c.contents.every((x) => x.published));
  const other = await fall(s.admin, "SWE0613-2123");
  assert.equal((await s.rafi.get(`/api/courses/${other.id}`)).status, 403);
});

test("the catalog is the programme's list: 8 semesters, the 8th is the internship and viva", async () => {
  const cat = (await s.admin.get("/api/catalog")).body;
  assert.deepEqual([...new Set(cat.map((c) => c.level))], [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(cat.length, 65);
  const perLevel = [1, 2, 3, 4, 5, 6, 7, 8].map((l) => cat.filter((c) => c.level === l).length);
  assert.deepEqual(perLevel, [8, 8, 9, 11, 9, 9, 9, 2]);
  assert.deepEqual(cat.filter((c) => c.level === 1).map((c) => c.code), ["SWE0613-1121", "SWE0613-1122", "SWE0541-1123", "EEE0712-1101W", "EEE0712-1102W", "MAT0541-1105W", "ENG0231-1101W", "ENG0231-1102W"], "in the order of the list");
  assert.ok(cat.some((c) => c.title === "Algorithm Design & Analysis" && c.code === "SWE0613-2229"));
  assert.ok(cat.some((c) => c.title === "Project Work-II" && c.kind === "project"));
  const option = cat.filter((c) => c.code === "SWE06**");
  assert.deepEqual(option.map((c) => [c.title, c.kind, c.credits]), [["Option", "theory", 3], ["Option Lab", "lab", 1.5]], "a code can repeat with another title");
  assert.equal(cat.find((c) => c.title === "English Language Lab 1").kind, "lab");
  const eighth = cat.filter((c) => c.level === 8);
  assert.deepEqual(eighth.map((c) => [c.title, c.credits, c.kind]), [["Internship", 18, "internship"], ["Comprehensive Viva Voce", 1, "project"]]);
  assert.equal((await s.admin.post("/api/catalog", { level: 8, code: "SWE 499", title: "Extra", credits: 3 })).status, 400);
  assert.equal((await s.admin.del(`/api/catalog/${eighth[0].id}`)).status, 400);
  assert.equal((await s.kamal.post("/api/catalog", { level: 3, code: "SWE 217", title: "X", credits: 3 })).status, 403);
});

test("courses have no teacher in the catalog; adding one offers it to the batch at that level", async () => {
  const added = await s.admin.post("/api/catalog", { level: 3, code: "SWE 217", title: "Numerical Methods", credits: 3 });
  assert.equal(added.status, 201);
  assert.equal(added.body.teacherId, undefined);
  const offered = await fall(s.admin, "SWE 217");
  assert.equal(offered.batch, "SWE 2023", "SWE 2023 is in the 3rd semester");
  assert.equal(offered.teacherId, null);
  const renamed = await s.admin.patch(`/api/catalog/${added.body.id}`, { title: "Numerical Analysis" });
  assert.equal(renamed.status, 200);
  assert.equal((await fall(s.admin, "SWE 217")).title, "Numerical Analysis");
  assert.equal((await s.admin.del(`/api/catalog/${added.body.id}`)).status, 204);
  assert.equal(await fall(s.admin, "SWE 217"), undefined, "an offering nobody joined is dropped");
});

test("the course list loads into an existing database without a wipe", async () => {
  const { loadCatalog } = require("../src/seed/loadCatalog");
  const { CatalogCourse } = require("../src/models");
  const quiet = () => {};
  assert.deepEqual(await loadCatalog({ log: quiet }), { add: 0, update: 0, remove: 0, kept: 0, applied: false }, "the seeded list matches");

  // An old database: a course that is no longer in the list, a changed credit, a missing course.
  await CatalogCourse.create({ level: 2, code: "SWE 125", title: "Calculus and Linear Algebra", credits: 3 });
  await CatalogCourse.update({ credits: 3 }, { where: { code: "SWE0613-1228" } });
  await CatalogCourse.destroy({ where: { code: "SOC0314-1203W" } });
  const dry = await loadCatalog({ log: quiet });
  assert.deepEqual(dry, { add: 1, update: 1, remove: 1, kept: 0, applied: false });
  assert.ok(await CatalogCourse.findOne({ where: { code: "SWE 125" } }), "a dry run changes nothing");

  const done = await loadCatalog({ apply: true, log: quiet });
  assert.equal(done.applied, true);
  assert.equal(await CatalogCourse.findOne({ where: { code: "SWE 125" } }), null);
  assert.equal(Number((await CatalogCourse.findOne({ where: { code: "SWE0613-1228" } })).credits), 2);
  assert.ok(await CatalogCourse.findOne({ where: { code: "SOC0314-1203W" } }));
  assert.equal((await s.admin.get("/api/catalog")).body.length, 65);
  assert.deepEqual(await loadCatalog({ apply: true, log: quiet }), { add: 0, update: 0, remove: 0, kept: 0, applied: true }, "running it again is harmless");
});

test("the office assigns teachers course by course", async () => {
  const c = await fall(s.admin, "CSE0613-2119W");
  assert.equal(c.teacherId, null);
  const nadiaId = (await s.nadia.get("/api/auth/me")).body.user.id;
  assert.equal((await s.kamal.put(`/api/courses/${c.id}/teacher`, { teacherId: nadiaId })).status, 403);
  const r = await s.admin.put(`/api/courses/${c.id}/teacher`, { teacherId: nadiaId });
  assert.equal(r.status, 200);
  assert.equal(r.body.teacherName, "Nadia Sultana");
  assert.ok(await fall(s.nadia, "CSE0613-2119W"), "the teacher now sees it");
  await s.admin.put(`/api/courses/${c.id}/teacher`, { teacherId: null });
});

/* ---------- Batches ---------- */

const csv = (rows) => Buffer.from(["Registration No,Name", ...rows].join("\n"));
function pdf(lines) {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    lines.forEach((l) => doc.text(l));
    doc.end();
  });
}

test("a new batch starts in the 1st semester with its student list, courses and routine", async () => {
  const token = await login("admin@iict.edu", "Admin@123");
  const list = csv(["2025831001,Arif Hasan", "2025831002,\"Chowdhury, Mim\"", "2022831001,Already Elsewhere", "bad row"]);

  // Step 1: preview saves nothing.
  const preview = await api().post("/api/batches/preview").set("Authorization", `Bearer ${token}`)
    .field("name", "SWE 2025").field("session", "2025-26").attach("file", list, "swe2025.csv");
  assert.equal(preview.status, 200, JSON.stringify(preview.body));
  assert.equal(preview.body.newStudents, 2);
  assert.equal(preview.body.students.find((x) => x.reg === "2022831001").inBatch, "SWE 2022");
  assert.equal(preview.body.courses.length, 8);
  assert.equal((await s.admin.get("/api/batches")).body.some((b) => b.name === "SWE 2025"), false, "nothing saved yet");

  // Step 2: the name must be typed again.
  const unconfirmed = await api().post("/api/batches").set("Authorization", `Bearer ${token}`).field("name", "SWE 2025").field("session", "2025-26");
  assert.equal(unconfirmed.status, 400);
  const res = await api().post("/api/batches").set("Authorization", `Bearer ${token}`)
    .field("name", "SWE 2025").field("session", "2025-26").field("confirm", "swe 2025")
    .attach("file", list, "swe2025.csv");
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.batch.level, 1);
  assert.equal(res.body.batch.levelLabel, "1st semester");
  assert.equal(res.body.added, 2);
  assert.deepEqual(res.body.skipped, ["2022831001"]);
  assert.equal(res.body.courses, 8);

  const students = (await s.admin.get(`/api/students?batchId=${res.body.batch.id}`)).body;
  assert.deepEqual(students.map((x) => x.name), ["Arif Hasan", "Chowdhury, Mim"]);

  // Imported students are enrolled in the batch's courses straight away.
  const arif = as((await api().post("/api/auth/activate").send({ email: "2025831001@student.iict.edu", password: "Password1" })).body.token);
  const theirs = (await courses(arif)).filter((c) => c.batch === "SWE 2025");
  assert.equal(theirs.length, 8, "courses show up without asking to join");
  const grades = (await arif.get("/api/grades")).body;
  assert.ok(theirs.every((c) => grades[c.id]), "and so do their grade reports");

  const routine = (await s.admin.get("/api/routine")).body;
  assert.ok(routine.batches.some((b) => b.name === "SWE 2025"));
  const mine = routine.sessions.filter((x) => x.batch === "SWE 2025");
  assert.ok(mine.length >= 5, "its classes were placed in the routine");
  assert.ok(mine.every((x) => !x.clash), "without clashing with other batches");
  assert.equal(routine.semester.changedSincePublish, true, "the published routine is flagged as changed");
});

test("students can be imported from a PDF list and added one by one", async () => {
  const batch = (await s.admin.get("/api/batches")).body.find((b) => b.name === "SWE 2025");
  const token = await login("admin@iict.edu", "Admin@123");
  const file = await pdf(["IICT — SWE 2025 student list", "Sl  Registration  Name", "1  2025831003  Nabila Islam", "2  2025831004  Rakib Hossain"]);
  const res = await api().post(`/api/batches/${batch.id}/students/import`).set("Authorization", `Bearer ${token}`).attach("file", file, "list.pdf");
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.added, 2);
  const bad = await api().post(`/api/batches/${batch.id}/students/import`).set("Authorization", `Bearer ${token}`).attach("file", Buffer.from("hello"), "list.docx");
  assert.equal(bad.status, 400);
  const one = await s.admin.post("/api/students", { reg: "2025831005", name: "Tania Akter", batchId: batch.id });
  assert.equal(one.status, 201);
  assert.equal(one.body.batch, "SWE 2025");
  assert.equal((await s.admin.post("/api/batches", { name: "SWE 2025", session: "2025-26", confirm: "SWE 2025" })).status, 409);

  // A student added later sees the batch's courses, attendance and deadlines too.
  const tania = as((await api().post("/api/auth/activate").send({ email: "2025831005@student.iict.edu", password: "Password1" })).body.token);
  const mine = (await courses(tania)).filter((c) => c.batch === "SWE 2025");
  assert.equal(mine.length, 8);
  const att = (await tania.get("/api/attendance")).body;
  assert.ok(mine.every((c) => att[c.id]), "attendance is there for every course");

  // Editing a name or marking a student inactive is gone.
  assert.equal((await s.admin.patch("/api/students/2025831005", { name: "X" })).status, 404);
});

test("students missing from their batch's courses are filled in", async () => {
  const { backfillEnrollments } = require("../src/modules/courses/offerings.service");
  const { Enrollment, Course } = require("../src/models");
  const c = await fall(s.admin, "SWE0613-2122");
  await Enrollment.destroy({ where: { courseId: c.id, reg: "2023831002" } });
  assert.ok((await backfillEnrollments()) >= 1);
  assert.ok(await Enrollment.findOne({ where: { courseId: c.id, reg: "2023831002", status: "active" } }));
  assert.ok(await Course.findByPk(c.id));
});

test("a batch added by mistake can be removed, with its name typed; a batch in use can't", async () => {
  const used = (await s.admin.get("/api/batches")).body.find((b) => b.name === "SWE 2022");
  const check = (await s.admin.get(`/api/batches/${used.id}/removal`)).body;
  assert.equal(check.possible, false);
  assert.ok(check.reasons.includes("it has records from earlier semesters"));
  assert.equal((await s.admin.del(`/api/batches/${used.id}`).send({ confirm: "SWE 2022" })).status, 409);

  const token = await login("admin@iict.edu", "Admin@123");
  const made = await api().post("/api/batches").set("Authorization", `Bearer ${token}`)
    .field("name", "SWE 2099").field("session", "2099-00").field("confirm", "SWE 2099").attach("file", csv(["2099831001,Oops Student"]), "x.csv");
  assert.equal(made.status, 201);
  const id = made.body.batch.id;
  const ok = (await s.admin.get(`/api/batches/${id}/removal`)).body;
  assert.deepEqual(ok.willDelete.students, 1);
  assert.equal(ok.willDelete.courses, 8);
  assert.equal(ok.possible, true);
  assert.equal((await s.kamal.del(`/api/batches/${id}`).send({ confirm: "SWE 2099" })).status, 403);
  assert.equal((await s.admin.del(`/api/batches/${id}`).send({ confirm: "swe 2099" })).status, 400, "the exact name");
  assert.equal((await s.admin.del(`/api/batches/${id}`).send({ confirm: "SWE 2099" })).status, 200);
  assert.equal((await s.admin.get("/api/batches")).body.some((b) => b.name === "SWE 2099"), false);
  assert.equal((await s.admin.get("/api/routine")).body.sessions.some((x) => x.batch === "SWE 2099"), false, "its classes left the routine");
  assert.equal((await s.admin.get("/api/students")).body.some((x) => x.reg === "2099831001"), false);
});

/* ---------- Routine ---------- */

test("routine: the office sees every batch; teachers and students only their part", async () => {
  const admin = (await s.admin.get("/api/routine")).body;
  assert.deepEqual(admin.batches.map((b) => b.name).slice(0, 4), ["SWE 2021", "SWE 2022", "SWE 2023", "SWE 2024"]);
  assert.ok(admin.sessions.every((x) => !x.extra), "the office sees no teacher extras");

  const kamal = (await s.kamal.get("/api/routine")).body;
  assert.ok(kamal.sessions.length > 0);
  assert.ok(kamal.sessions.every((x) => x.teacherName === "Dr. Kamal Ahmed"), "only their own courses");
  assert.ok(kamal.sessions.some((x) => x.extra));

  const rafi = (await s.rafi.get("/api/routine")).body;
  assert.ok(rafi.sessions.every((x) => x.batch === "SWE 2022"), "only their batch");
  assert.ok(rafi.sessions.some((x) => x.code === "CSE0612-3113W"));
  const all = (await s.admin.get("/api/routine")).body.sessions;
  assert.ok(!all.some((x) => x.code === "SWE0610-4150"), "thesis/project work has no weekly classes");
  assert.ok(all.some((x) => x.code === "SWE06**" && x.batch === "SWE 2021"), "the option course and its lab are scheduled");
  assert.ok(!rafi.sessions.some((x) => x.code === "SWE0613-2123"));
});

test("routine: regenerated drafts stay hidden until published; publishing posts the PDF as a notice", async () => {
  const gen = await s.admin.post("/api/routine/generate");
  assert.equal(gen.status, 200);
  assert.ok(gen.body.sessions > 20);
  assert.ok(gen.body.routine.sessions.every((x) => !x.clash), "the template has no clashes");

  // Back to a draft: a fresh semester routine (simulate by a new semester later); here check flag + publish.
  const before = (await s.admin.get("/api/routine")).body;
  assert.equal(before.semester.changedSincePublish, true);
  const pub = await s.admin.post("/api/routine/publish");
  assert.equal(pub.status, 200);
  assert.equal(pub.body.routine.semester.changedSincePublish, false);

  const notices = (await s.rafi.get("/api/announcements")).body.filter((n) => n.category === "routine");
  assert.ok(notices[0].title.startsWith("Updated class routine"));
  assert.ok(notices[0].hasFile);
  const file = await s.rafi.get(`/api/announcements/${notices[0].id}/file`);
  assert.equal(file.status, 200);
  assert.equal(file.headers["content-type"], "application/pdf");
  assert.equal((await s.kamal.post("/api/routine/publish")).status, 403);

  // The office can download the routine as a PDF before publishing.
  const draft = await s.admin.get("/api/routine/pdf").buffer(true).parse((res, cb) => { const b = []; res.on("data", (c) => b.push(c)); res.on("end", () => cb(null, Buffer.concat(b))); });
  assert.equal(draft.status, 200);
  assert.equal(draft.headers["content-type"], "application/pdf");
  assert.equal(draft.body.subarray(0, 5).toString(), "%PDF-");
  assert.equal((await s.kamal.get("/api/routine/pdf")).status, 403);
});

test("rooms: the office keeps the list; classes must use a listed room", async () => {
  const list = (await s.kamal.get("/api/rooms")).body;
  assert.ok(list.some((r) => r.name === "Lab 1" && r.kind === "lab"));
  assert.equal((await s.rafi.get("/api/rooms")).status, 403);
  assert.equal((await s.kamal.post("/api/rooms", { name: "Room 999" })).status, 403);
  const added = await s.admin.post("/api/rooms", { name: "Room 305", kind: "classroom" });
  assert.equal(added.status, 201);
  assert.equal((await s.admin.post("/api/rooms", { name: "room 305" })).status, 409, "no duplicates");

  const c313 = await fall(s.admin, "CSE0612-3113W");
  const bad = await s.admin.post("/api/routine/sessions", { courseId: c313.id, day: "Fri", start: "09:00", end: "13:00", room: "Garden" });
  assert.equal(bad.status, 400);
  const ok = await s.admin.post("/api/routine/sessions", { courseId: c313.id, day: "Fri", start: "09:00", end: "13:00", room: "Room 305" });
  assert.equal(ok.status, 201, "a 4-hour class is fine");

  // Removing a room keeps the class booked in it, and it can still be edited.
  assert.equal((await s.admin.del(`/api/rooms/${added.body.id}`)).status, 204);
  assert.equal((await s.admin.put(`/api/routine/sessions/${ok.body.id}`, { day: "Fri", start: "09:30", end: "13:00", room: "Room 305" })).status, 200);
  assert.equal((await s.admin.put(`/api/routine/sessions/${ok.body.id}`, { day: "Fri", start: "09:30", end: "13:00", room: "Room 306" })).status, 400);
  assert.equal((await s.admin.del(`/api/routine/sessions/${ok.body.id}`)).status, 204);
});

test("regenerating with a different shuffle gives a different routine", async () => {
  const layout = (r) => r.sessions.map((x) => `${x.courseId}${x.day}${x.start}${x.room}`).sort().join();
  const a = await s.admin.post("/api/routine/generate", { seed: 11 });
  const b = await s.admin.post("/api/routine/generate", { seed: 12 });
  assert.notEqual(layout(a.body.routine), layout(b.body.routine));
  assert.ok(b.body.routine.sessions.every((x) => !x.clash));
  const rooms = new Set((await s.admin.get("/api/rooms")).body.map((r) => r.name));
  assert.ok(b.body.routine.sessions.every((x) => rooms.has(x.room)));
});

test("clash check blocks a clashing slot unless forced", async () => {
  const routine = (await s.admin.get("/api/routine")).body;
  const se = routine.sessions.find((x) => x.code === "SWE0613-3121");
  const c313 = await fall(s.admin, "CSE0612-3113W");
  const slot = { courseId: c313.id, day: se.day, start: se.start, end: se.end, room: se.room };
  const check = await s.admin.post("/api/routine/check", slot);
  const reasons = check.body.clashes.find((x) => x.code === "SWE0613-3121").reasons;
  assert.ok(reasons.includes(`same room (${se.room})`));
  assert.ok(reasons.includes("same batch"));
  assert.equal((await s.admin.post("/api/routine/sessions", slot)).status, 409);
  const forced = await s.admin.post("/api/routine/sessions", { ...slot, force: true });
  assert.equal(forced.status, 201);
  await s.admin.del(`/api/routine/sessions/${forced.body.id}`);
});

test("teachers add extras to their own courses only and can't edit main sessions", async () => {
  const c313 = await fall(s.admin, "CSE0612-3113W");
  assert.equal((await s.kamal.post("/api/routine/sessions", { courseId: c313.id, day: "Fri", start: "08:00", end: "09:00", room: "Lab 9" })).status, 403);
  const main = (await s.kamal.get("/api/routine")).body.sessions.find((x) => !x.extra && x.code === "SWE0613-3121");
  assert.equal((await s.kamal.put(`/api/routine/sessions/${main.id}`, { day: "Sun", start: "08:00", end: "09:00", room: "X" })).status, 403);
  assert.equal((await s.kamal.post(`/api/routine/sessions/${main.id}/cancel`, { reason: "Unwell" })).status, 200);
  const notes = (await s.rafi.get("/api/announcements")).body;
  assert.ok(notes.some((n) => n.title.startsWith("Class cancelled — Software Architecture")));
  await s.kamal.post(`/api/routine/sessions/${main.id}/reinstate`);
});

test("with FILES_IN_DB a wiped disk gets its files back from the database", async () => {
  const fs = require("fs");
  const path = require("path");
  const config = require("../src/config");
  const { StoredFile } = require("../src/models");
  config.filesInDb = true;
  try {
    const token = await login("admin@iict.edu", "Admin@123");
    const body = Buffer.alloc(1200 * 1024, 7); // three pieces of 512 KB
    const res = await api().post("/api/announcements").set("Authorization", `Bearer ${token}`)
      .field("title", "Exam seat plan").field("description", "Attached.").field("category", "exam").field("audience", "all")
      .attach("file", body, "seat-plan.pdf");
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const stored = await StoredFile.findAll({ attributes: ["name", "part"] });
    const name = stored[0].name;
    assert.equal(stored.filter((x) => x.name === name).length, 3);
    fs.rmSync(path.join(config.uploadDir, name)); // the host wiped the disk
    const dl = await api().get(`/api/announcements/${res.body.id}/file`).set("Authorization", `Bearer ${token}`).buffer(true).parse((r, cb) => { const b = []; r.on("data", (c) => b.push(c)); r.on("end", () => cb(null, Buffer.concat(b))); });
    assert.equal(dl.status, 200);
    assert.ok(Buffer.compare(dl.body, body) === 0, "the same bytes come back");

    const bad = await api().post("/api/announcements").set("Authorization", `Bearer ${token}`).field("title", "").attach("file", body, "x.pdf");
    assert.equal(bad.status, 400);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(new Set((await StoredFile.findAll({ attributes: ["name"] })).map((x) => x.name)).size, 1, "a failed upload leaves no copy");
  } finally {
    config.filesInDb = false;
  }
});

/* ---------- Joining a course ---------- */

test("students find a course by title and its teacher approves the request", async () => {
  const meherun = as((await api().post("/api/auth/activate").send({ email: "2021831002@student.iict.edu", password: "Password1" })).body.token);
  const found = (await meherun.get("/api/courses/search?q=design patt")).body;
  const se = found.find((c) => c.code === "SWE0613-3121");
  assert.equal(se.teacherName, "Dr. Kamal Ahmed");
  assert.equal(se.myStatus, "pending", "the seeded request is still pending");
  assert.equal((await meherun.post("/api/enrollments/requests", { courseId: se.id })).status, 409);
  assert.equal((await s.rafi.get("/api/courses/search?q=a")).status, 400, "at least two letters");

  const requests = (await s.kamal.get("/api/enrollments/requests")).body;
  const req = requests.find((r) => r.reg === "2021831002" && r.courseCode === "SWE0613-3121");
  assert.equal(req.studentBatch, "SWE 2021", "a retake from an older batch");
  assert.equal((await s.rafi.get("/api/courses/search?q=design patt")).body.find((c) => c.code === "SWE0613-3121").myStatus, "enrolled", "a batch's own students are in already");
  assert.equal((await s.admin.post(`/api/enrollments/requests/${req.id}/decision`, { approve: true })).status, 403, "the office no longer decides");
  assert.equal((await s.nadia.post(`/api/enrollments/requests/${req.id}/decision`, { approve: true })).status, 403, "only the course teacher");
  const ok = await s.kamal.post(`/api/enrollments/requests/${req.id}/decision`, { approve: true });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.status, "approved");
  assert.ok((await courses(meherun)).some((c) => c.code === "SWE0613-3121"));
});

test("a student outside any batch can ask too; approving adds them to the course's batch", async () => {
  const fresh = as((await api().post("/api/auth/activate").send({ email: "2024831050@student.iict.edu", name: "Late Admission", password: "Password1" })).body.token);
  const math = (await fresh.get("/api/courses/search?q=Discrete")).body.find((c) => c.code === "SWE0541-1123");
  const r = await fresh.post("/api/enrollments/requests", { courseId: math.id });
  assert.equal(r.status, 201);
  assert.equal(r.body.outcome, "requested");
  const req = (await s.nadia.get("/api/enrollments/requests")).body.find((x) => x.reg === "2024831050");
  assert.equal(req.studentBatch, null);
  assert.equal((await s.nadia.post(`/api/enrollments/requests/${req.id}/decision`, { approve: true })).status, 200);
  const st = (await s.admin.get("/api/students")).body.find((x) => x.reg === "2024831050");
  assert.equal(st.batch, "SWE 2024");
});

/* ---------- Notices and assignments ---------- */

test("assignments aren't posted as announcements", async () => {
  const c = await fall(s.kamal, "SWE0613-3121");
  const before = (await s.rafi.get("/api/announcements")).body.length;
  const token = await login("kamal.ahmed@iict.edu", "Teacher@123");
  const res = await api().post("/api/assignments").set("Authorization", `Bearer ${token}`)
    .field("courseId", String(c.id)).field("title", "Use case diagram").field("due", new Date(Date.now() + 86400000).toISOString());
  assert.equal(res.status, 201);
  assert.equal((await s.rafi.get("/api/announcements")).body.length, before);
  assert.ok((await s.rafi.get("/api/assignments")).body.some((a) => a.title === "Use case diagram"));
  assert.equal((await s.kamal.post("/api/announcements", { courseId: c.id, category: "assignment", title: "x" })).status, 400);
});

test("notices: admin sees only office posts, teachers their own plus office", async () => {
  const admin = (await s.admin.get("/api/announcements")).body;
  assert.ok(admin.length > 0 && admin.every((n) => n.from === "admin"));
  const kamalId = (await s.kamal.get("/api/auth/me")).body.user.id;
  const kamal = (await s.kamal.get("/api/announcements")).body;
  assert.ok(kamal.every((n) => n.from === "admin" || n.from === kamalId));

  // Office notices go to everybody, teachers or students only.
  for (const audience of ["teachers", "students"]) {
    const r = await s.admin.post("/api/announcements", { title: `For ${audience}`, description: "x", audience, courseId: 5 });
    assert.equal(r.status, 201);
    assert.equal(r.body.audience, audience);
    assert.equal(r.body.courseId, null, "office notices are institute-wide");
  }
  const seenBy = async (who) => (await who.get("/api/announcements")).body.map((n) => n.title);
  assert.ok((await seenBy(s.kamal)).includes("For teachers"));
  assert.ok(!(await seenBy(s.kamal)).includes("For students"));
  assert.ok((await seenBy(s.rafi)).includes("For students"));
  assert.ok(!(await seenBy(s.rafi)).includes("For teachers"));
  assert.equal((await s.admin.post("/api/announcements", { title: "x", audience: "parents" })).status, 400);
});

test("assignment submission with a file; marks hidden until published", async () => {
  const a = (await s.rafi.get("/api/assignments")).body.find((x) => x.title === "Architecture document — first draft");
  const token = await login("2022831001@student.iict.edu", "Student@123");
  const up = await api().post(`/api/assignments/${a.id}/submission`).set("Authorization", `Bearer ${token}`).field("comment", "Team 2").attach("file", Buffer.from("srs"), "srs-rafi.docx");
  assert.equal(up.status, 201);
  await s.kamal.patch(`/api/assignments/${a.id}/submissions/2022831001`, { mark: 17, feedback: "Solid" });
  let mine = (await s.rafi.get("/api/assignments")).body.find((x) => x.id === a.id).submissions["2022831001"];
  assert.equal(mine.mark, undefined);
  await s.kamal.patch(`/api/assignments/${a.id}`, { marksPublished: true });
  mine = (await s.rafi.get("/api/assignments")).body.find((x) => x.id === a.id).submissions["2022831001"];
  assert.equal(mine.mark, 17);
});

/* ---------- Grades ---------- */

test("midterms combine by the teacher's choice: best, average or weighted", async () => {
  const c = await fall(s.kamal, "SWE0613-3121");
  await s.kamal.put(`/api/grades/${c.id}/marks`, { reg: "2022831001", midterm1: 12, midterm2: 18, evaluation: 8 });
  const m = async () => (await s.kamal.get("/api/grades")).body[c.id];
  let g = await m();
  assert.equal(g.midtermMethod, "best");
  assert.equal(g.marks["2022831001"].midterm, 18);
  await s.kamal.put(`/api/grades/${c.id}/method`, { method: "average" });
  assert.equal((await m()).marks["2022831001"].midterm, 15);
  await s.kamal.put(`/api/grades/${c.id}/method`, { method: "weighted", bestWeight: 70 });
  g = await m();
  assert.equal(g.marks["2022831001"].midterm, 16.2, "70% of 18 + 30% of 12");
  assert.equal(g.bestWeight, 70);
  assert.equal((await s.kamal.put(`/api/grades/${c.id}/method`, { method: "weighted", bestWeight: 40 })).status, 400, "the best one gets the heavier weight");
  assert.equal((await s.nadia.put(`/api/grades/${c.id}/method`, { method: "best" })).status, 403);
});

test("results flow: publish → query → send → approve; the office never sees Midterm 1 and 2", async () => {
  const c = await fall(s.kamal, "SWE0613-3121");
  assert.equal((await s.kamal.post(`/api/grades/${c.id}/publish`)).status, 200);
  const mine = (await s.rafi.get("/api/grades")).body[c.id];
  assert.deepEqual(Object.keys(mine.marks), ["2022831001"]);
  assert.equal(mine.marks["2022831001"].midterm1, 12, "students see both midterms");
  assert.equal((await s.rafi.post(`/api/grades/${c.id}/query`, { note: "Midterm 1 was 14" })).status, 200);
  assert.equal((await s.admin.get("/api/grades")).body[c.id].marks["2022831001"], undefined, "office sees nothing before it's sent");
  assert.equal((await s.kamal.post(`/api/grades/${c.id}/send`)).status, 200);
  const office = (await s.admin.get("/api/grades")).body[c.id];
  assert.deepEqual(Object.keys(office.marks["2022831001"]).sort(), ["evaluation", "midterm"]);
  assert.equal(office.midtermMethod, undefined, "the office doesn't see how the midterm was combined");
  assert.equal(office.bestWeight, undefined);
  assert.ok(office.history.every((h) => !/midterm/i.test(h.text)));
  assert.ok(office.history.length > 0 && office.history.every((h) => !Number.isNaN(Date.parse(h.at))), "history carries real timestamps");
  assert.deepEqual(office.reviews, {});
  assert.equal((await s.kamal.put(`/api/grades/${c.id}/marks`, { reg: "2022831001", midterm1: 14 })).status, 400, "locked once sent");
  assert.equal((await s.admin.post(`/api/grades/${c.id}/approve`)).status, 200);
});

test("earlier semesters stay editable: reopen an approved report, fix marks and attendance, send again", async () => {
  const c = await spring(s.kamal, "SWE0613-2233");
  assert.ok(c, "last semester's course is listed");
  const grades = (await s.kamal.get("/api/grades")).body[c.id];
  assert.equal(grades.status, "approved");
  assert.equal((await s.kamal.put(`/api/grades/${c.id}/marks`, { reg: "2022831001", evaluation: 10 })).status, 400);
  const att = (await s.kamal.get("/api/attendance")).body[c.id];
  assert.equal((await s.kamal.put(`/api/attendance/${c.id}/marks`, { dateId: att.dateIds[3], reg: "2022831001", present: true })).status, 400);

  const reopened = await s.kamal.post(`/api/grades/${c.id}/reopen`);
  assert.equal(reopened.status, 200);
  assert.equal(reopened.body.status, "draft");
  assert.equal((await s.kamal.put(`/api/grades/${c.id}/marks`, { reg: "2022831001", evaluation: 10 })).status, 200);
  const fixed = await s.kamal.put(`/api/attendance/${c.id}/marks`, { dateId: att.dateIds[3], reg: "2022831001", present: true });
  assert.equal(fixed.status, 200);
  assert.equal(fixed.body.summary["2022831001"].pct, 100);
  assert.equal((await s.kamal.post(`/api/attendance/${c.id}/dates`, { date: "2026-02-09" })).status, 201);

  await s.kamal.post(`/api/grades/${c.id}/publish`);
  await s.kamal.post(`/api/grades/${c.id}/send`);
  assert.equal((await s.admin.post(`/api/grades/${c.id}/approve`)).status, 200);

  const oldAssignment = (await s.kamal.get("/api/assignments")).body.find((a) => a.title === "CPU scheduling worksheet");
  assert.equal((await s.kamal.patch(`/api/assignments/${oldAssignment.id}/submissions/2022831001`, { mark: 9 })).status, 200, "earlier assignments can still be marked");
});

test("attendance marks follow the IICT scale", async () => {
  const c = await fall(s.nadia, "CSE0612-3113W");
  const at = (await s.nadia.get("/api/attendance")).body[c.id];
  assert.equal(at.summary["2022831001"].mark, 10);
  assert.equal(at.summary["2022831005"].pct, 33);
  assert.equal(at.summary["2022831005"].notEligible, true);
  assert.equal(at.summary["2022831005"].mark, 0);
});

/* ---------- Semesters ---------- */

test("starting a semester moves every batch up one; after the 8th they graduate", async () => {
  assert.equal((await s.kamal.post("/api/semesters/start-next", { name: "Spring 2027", closing: "Fall 2026" })).status, 403);
  const preview = (await s.admin.get("/api/semesters/start-next/preview")).body;
  assert.equal(preview.current.name, "Fall 2026");
  assert.deepEqual(preview.batches.find((b) => b.name === "SWE 2022"), { id: preview.batches.find((b) => b.name === "SWE 2022").id, name: "SWE 2022", from: 5, fromLabel: "5th semester", graduates: false, to: 6, toLabel: "6th semester", courses: 9, credits: 18 });
  assert.equal((await s.admin.post("/api/semesters/start-next", { name: "Spring 2027" })).status, 400, "the office has to type the semester that ends");
  assert.equal((await s.admin.post("/api/semesters/start-next", { name: "Spring 2027", closing: "Fall 2025" })).status, 400);
  const r = await s.admin.post("/api/semesters/start-next", { name: "Spring 2027", closing: "fall 2026" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const lv = Object.fromEntries(r.body.moved.map((m) => [m.name, m.level]));
  assert.deepEqual(lv, { "SWE 2021": 8, "SWE 2022": 6, "SWE 2023": 4, "SWE 2024": 2, "SWE 2025": 2 });
  assert.deepEqual(r.body.graduated, []);
  assert.ok(r.body.sessions > 0, "a draft routine was generated");

  const sems = (await s.admin.get("/api/semesters")).body;
  assert.equal(sems.find((x) => x.name === "Fall 2026").status, "grading", "Fall still has unapproved results");
  const fallCard = sems.find((x) => x.name === "Fall 2026").batches.find((b) => b.name === "SWE 2022");
  assert.equal(fallCard.levelLabel, "5th semester", "earlier semesters remember each batch's level");
  assert.ok(fallCard.students > 0 && fallCard.courses.length === 9);

  const internship = (await courses(s.admin)).filter((c) => c.semesterId === r.body.id && c.batch === "SWE 2021");
  assert.deepEqual(internship.map((c) => [c.code, c.credits]).sort(), [["SWE0610-4160", 1], ["SWE0613-4220", 18]]);
  assert.equal((await s.rafi.get("/api/routine")).body.published, false, "students don't see the new draft routine");

  const next = await s.admin.post("/api/semesters/start-next", { name: "Fall 2027", closing: "Spring 2027" });
  assert.deepEqual(next.body.graduated, ["SWE 2021"]);
  const batches = (await s.admin.get("/api/batches")).body;
  assert.equal(batches.find((b) => b.name === "SWE 2021").status, "graduated");
  assert.equal(batches.find((b) => b.name === "SWE 2022").level, 7);
});

test("a semester start can be undone until anything happens in it", async () => {
  const sems = (await s.admin.get("/api/semesters")).body;
  const fall27 = sems.find((x) => x.name === "Fall 2027");
  assert.deepEqual(fall27.undo, { possible: true, reasons: [], previous: "Spring 2027" });
  assert.equal((await s.kamal.post(`/api/semesters/${fall27.id}/undo-start`)).status, 403);
  const undo = await s.admin.post(`/api/semesters/${fall27.id}/undo-start`);
  assert.equal(undo.status, 200, JSON.stringify(undo.body));
  const after = (await s.admin.get("/api/semesters")).body;
  assert.equal(after.find((x) => x.name === "Fall 2027"), undefined);
  assert.equal(after.find((x) => x.name === "Spring 2027").status, "active");
  const batches = (await s.admin.get("/api/batches")).body;
  assert.equal(batches.find((b) => b.name === "SWE 2021").status, "active", "graduation is undone");
  assert.equal(batches.find((b) => b.name === "SWE 2021").level, 8);
  assert.equal(batches.find((b) => b.name === "SWE 2022").level, 6);

  // Once the routine is out, the start stays.
  await s.admin.post("/api/routine/publish");
  const spring27 = (await s.admin.get("/api/semesters")).body.find((x) => x.name === "Spring 2027");
  assert.equal(spring27.undo.possible, false);
  assert.ok(spring27.undo.reasons.includes("the routine was published"));
  assert.equal((await s.admin.post(`/api/semesters/${spring27.id}/undo-start`)).status, 409);
});
