const { test } = require("node:test");
const assert = require("node:assert/strict");
const { midtermScore } = require("../src/utils/midterm");
const { buildTemplate, sessionsNeeded, seededRandom } = require("../src/utils/routineTemplate");
const { lanesFor, timeRange } = require("../src/utils/routinePdf");
const { parseText } = require("../src/utils/rosterImport");
const { clashReasons } = require("../src/utils/clash");

test("midterm methods", () => {
  assert.equal(midtermScore(12, 18, "best"), 18);
  assert.equal(midtermScore(12, 18, "average"), 15);
  assert.equal(midtermScore(12, 18, "weighted", 70), 16.2);
  assert.equal(midtermScore(18, 12, "weighted", 70), 16.2, "weight follows the better one, not the order");
  assert.equal(midtermScore(12, 18, "weighted", 30), 15, "never less than 50% on the better one");
});

test("routine template places every class without clashes", () => {
  const courses = [];
  let id = 1;
  for (const [batchId, level] of [[1, 1], [2, 3], [3, 5], [4, 7]]) {
    for (let i = 0; i < 4; i++) courses.push({ id: id++, batchId, level, kind: i === 3 ? "lab" : "theory", credits: i === 3 ? 1.5 : 3, teacherId: (i % 2) + 1, code: `C${id}` });
  }
  courses.push({ id: id++, batchId: 5, level: 8, kind: "internship", credits: 18, teacherId: 1 });
  const slots = buildTemplate(courses);
  const expected = courses.reduce((n, c) => n + sessionsNeeded(c), 0);
  assert.equal(slots.length, expected);
  const by = Object.fromEntries(courses.map((c) => [c.id, c]));
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      assert.deepEqual(clashReasons(by[slots[i].courseId], slots[i], by[slots[j].courseId], slots[j]), []);
    }
  }
  const days = slots.filter((x) => x.courseId === 1).map((x) => x.day);
  assert.equal(new Set(days).size, days.length, "a course meets on different days");
});

test("regenerating shuffles the layout but never clashes, and labs take 3-hour blocks in labs", () => {
  const courses = [];
  let id = 1;
  for (const [batchId, level] of [[1, 1], [2, 3], [3, 5], [4, 7]]) {
    for (let i = 0; i < 5; i++) courses.push({ id: id++, batchId, level, kind: i === 4 ? "lab" : "theory", credits: i === 4 ? 1.5 : 3, teacherId: (i % 3) + 1, code: `C${id}` });
  }
  const rooms = { classrooms: ["Room 101", "Room 102", "Room 103", "Room 104"], labs: ["Lab 1", "Lab 2"] };
  const by = Object.fromEntries(courses.map((c) => [c.id, c]));
  const layouts = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const slots = buildTemplate(courses, [], { ...rooms, random: seededRandom(seed) });
    assert.equal(slots.length, courses.reduce((n, c) => n + sessionsNeeded(c), 0), `seed ${seed} placed every class`);
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) assert.deepEqual(clashReasons(by[slots[i].courseId], slots[i], by[slots[j].courseId], slots[j]), [], `seed ${seed}`);
    }
    for (const x of slots) {
      const lab = by[x.courseId].kind === "lab";
      assert.equal(rooms[lab ? "labs" : "classrooms"].includes(x.room), true, "rooms come from the list");
      if (lab) assert.ok(["09:00-12:00", "10:30-13:30", "14:00-17:00"].includes(`${x.start}-${x.end}`), "a lab is one 3-hour block");
    }
    layouts.add(JSON.stringify(slots));
  }
  assert.ok(layouts.size > 180, "almost every shuffle gives a different routine");
  assert.deepEqual(buildTemplate(courses, [], rooms), buildTemplate(courses, [], rooms), "without shuffling the template is stable");
});

test("the PDF time axis fits long classes and stacks overlapping ones", () => {
  assert.deepEqual(timeRange([{ start: "08:30", end: "18:15" }]), { from: 8 * 60, to: 19 * 60 });
  assert.deepEqual(timeRange([]), { from: 9 * 60, to: 17 * 60 });
  const lanes = lanesFor([{ start: "09:00", end: "13:00" }, { start: "10:30", end: "12:00" }, { start: "13:00", end: "14:00" }]);
  assert.equal(lanes.length, 2);
  assert.equal(lanes[0].length, 2, "the 1 pm class follows the 9–1 class on the same lane");
});

test("student lists are read from CSV and PDF text", () => {
  const c = parseText("Reg,Name\n2025831001,Arif Hossain\n\"2025831002\",\"Rahman, Tasnim\"\n2025831003,\nnot a student", { csv: true });
  assert.deepEqual(c.students, [{ reg: "2025831001", name: "Arif Hossain" }, { reg: "2025831002", name: "Rahman, Tasnim" }]);
  assert.equal(c.problems.length, 1);
  const p = parseText("Sl Registration Name\n1   2025831004   Mim Akter\nArif Hasan 2025831005", { csv: false });
  assert.deepEqual(p.students, [{ reg: "2025831004", name: "Mim Akter" }, { reg: "2025831005", name: "Arif Hasan" }]);
});
