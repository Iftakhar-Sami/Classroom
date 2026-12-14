const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { api, login, as, signIn, reset, close } = require("./helpers");

before(reset);
after(close);

test("wrong password is rejected with one generic message", async () => {
  const res = await api().post("/api/auth/login").send({ email: "admin@iict.edu", password: "nope" });
  assert.equal(res.status, 401);
  assert.equal(res.body.error, "Wrong email or password.");
});

test("protected routes need a token", async () => {
  assert.equal((await api().get("/api/courses")).status, 401);
});

test("admin opens a teacher account; the server generates the password and the teacher must change it", async () => {
  const { admin } = await signIn("admin");
  const withPassword = await admin.post("/api/teachers", { name: "Rina Das", email: "rina.das@iict.edu", designation: "Lecturer", password: "FirstPass1" });
  assert.equal(withPassword.status, 400, "the admin can't choose the password");

  const created = await admin.post("/api/teachers", { name: "Rina Das", email: "rina.das@iict.edu", designation: "Lecturer" });
  assert.equal(created.status, 201);
  assert.match(created.body.password, /^[A-Za-z0-9]{10}$/);
  assert.equal(created.body.teacher.mustReset, true);

  const first = created.body.password;
  const t = as(await login("rina.das@iict.edu", first));
  const me = await t.get("/api/auth/me");
  assert.equal(me.body.user.mustChangePassword, true);
  assert.equal((await t.get("/api/courses")).status, 403, "blocked until the password is changed");

  assert.equal((await t.post("/api/auth/change-password", { currentPassword: "wrong", newPassword: "NewPass123" })).status, 400);
  const changed = await t.post("/api/auth/change-password", { currentPassword: first, newPassword: "NewPass123" });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.user.mustChangePassword, false);
  assert.equal((await t.get("/api/courses")).status, 200);
});

test("admin can only generate a new password for a teacher, not type one", async () => {
  const { admin } = await signIn("admin");
  const list = await admin.get("/api/teachers");
  const nadia = list.body.find((t) => t.email === "nadia.sultana@iict.edu");
  const gen = await admin.post(`/api/teachers/${nadia.id}/password`, { password: "Chosen123" });
  assert.equal(gen.status, 200);
  assert.notEqual(gen.body.password, "Chosen123", "a typed password is ignored");
  assert.match(gen.body.password, /^[A-Za-z0-9]{10}$/);
  await assert.rejects(login("nadia.sultana@iict.edu", "Teacher@123"));
  const t = as(await login("nadia.sultana@iict.edu", gen.body.password));
  assert.equal((await t.get("/api/auth/me")).body.user.mustChangePassword, true);
});

test("suspended teachers can't sign in and live tokens stop working", async () => {
  const { admin, kamal } = await signIn("admin", "kamal");
  const kamalId = (await kamal.get("/api/auth/me")).body.user.id;
  await admin.patch(`/api/teachers/${kamalId}`, { status: "suspended" });
  assert.equal((await kamal.get("/api/courses")).status, 403);
  const res = await api().post("/api/auth/login").send({ email: "kamal.ahmed@iict.edu", password: "Teacher@123" });
  assert.equal(res.status, 403);
  await admin.patch(`/api/teachers/${kamalId}`, { status: "active" });
});

test("only the admin manages teachers", async () => {
  const { kamal } = await signIn("kamal");
  assert.equal((await kamal.get("/api/teachers")).status, 403);
});

test("students activate with their university email; reg comes from the email", async () => {
  const bad = await api().post("/api/auth/activate").send({ email: "sadia@gmail.com", password: "Password1" });
  assert.equal(bad.status, 400);

  const ok = await api().post("/api/auth/activate").send({ email: "2022831003@student.iict.edu", password: "Password1" });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.reg, "2022831003");
  assert.equal(ok.body.user.name, "Sadia Islam", "name comes from the batch list");
  assert.equal(ok.body.user.batch, "SWE 2022");
  assert.equal(ok.body.user.levelLabel, "5th semester");

  const again = await api().post("/api/auth/activate").send({ email: "2022831003@student.iict.edu", password: "Password1" });
  assert.equal(again.status, 409);
});

test("inactive roster students can't activate; unknown students need a name", async () => {
  const inactive = await api().post("/api/auth/activate").send({ email: "2022831099@student.iict.edu", password: "Password1" });
  assert.equal(inactive.status, 403);
  const noName = await api().post("/api/auth/activate").send({ email: "2024831050@student.iict.edu", password: "Password1" });
  assert.equal(noName.status, 400);
  const withName = await api().post("/api/auth/activate").send({ email: "2024831050@student.iict.edu", name: "New Student", password: "Password1" });
  assert.equal(withName.status, 201);
  assert.equal(withName.body.user.onRoster, false);
});
