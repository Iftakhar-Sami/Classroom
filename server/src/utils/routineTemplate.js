/* Builds a starting weekly routine for a semester from the course list and
   the institute's room list.
   - Theory: one 90-minute class per 1.5 credits (at most three a week),
     on different days, preferably in the batch's own classroom.
   - Lab: one 3-hour block per 1.5 credits, in a lab room.
   - Project work, thesis, viva and the internship: no weekly classes.
   No batch, teacher or room is double-booked. Without `random` the result
   is always the same; with a random source (regenerate), course order, days,
   times and rooms are shuffled so every regeneration gives a new layout.
   The office edits the result freely before publishing it. */

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu"];
const SLOTS = [
  { start: "09:00", end: "10:30" },
  { start: "10:30", end: "12:00" },
  { start: "12:00", end: "13:30" },
  { start: "14:00", end: "15:30" },
  { start: "15:30", end: "17:00" },
];
/* Slot ranges a 3-hour lab can take (back-to-back slots only). */
const LAB_BLOCKS = [[3, 4], [0, 1], [1, 2]];
const DEFAULT_ROOMS = {
  classrooms: ["Room 101", "Room 102", "Room 103", "Room 104", "Room 105", "Room 106", "Room 107", "Room 201", "Room 202", "Room 203"],
  labs: ["Lab 1", "Lab 2", "Lab 3"],
};

function sessionsNeeded(course) {
  if (course.kind === "internship" || course.kind === "project") return 0;
  const credits = Number(course.credits) || 0;
  if (course.kind === "lab") return Math.max(1, Math.round(credits / 1.5));
  return Math.max(1, Math.min(3, Math.round(credits / 1.5)));
}

/* Small seeded random source, so a regeneration can be reproduced in tests. */
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, random) {
  const out = [...list];
  if (!random) return out;
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const rotate = (list, k) => (list.length ? list.map((_, i) => list[(i + k) % list.length]) : list);

/* courses: [{ id, batchId, level, kind, credits, teacherId, code }]
   occupied: existing sessions [{ day, start, end, room, batchId, teacherId }]
   opts: { classrooms: [names], labs: [names], random: () => number }
   → [{ courseId, day, start, end, room }] */
function buildTemplate(courses, occupied = [], opts = {}) {
  // Placement is greedy, so a tight week can leave a class out. Try other
  // orders (still reproducible) until every class fits; keep the best.
  const needed = courses.reduce((n, c) => n + sessionsNeeded(c), 0);
  let best = placeOnce(courses, occupied, opts);
  const next = opts.random || seededRandom(1);
  for (let i = 0; i < 60 && best.length < needed; i++) {
    const tryOut = placeOnce(courses, occupied, { ...opts, random: seededRandom(Math.floor(next() * 2 ** 31)) });
    if (tryOut.length > best.length) best = tryOut;
  }
  return best;
}

function placeOnce(courses, occupied, opts) {
  const random = opts.random || null;
  const classrooms = opts.classrooms?.length ? opts.classrooms : (opts.labs?.length ? opts.labs : DEFAULT_ROOMS.classrooms);
  const labs = opts.labs?.length ? opts.labs : classrooms;

  const taken = { batch: new Set(), teacher: new Set(), room: new Set() };
  const key = (a, day, si) => `${a}|${day}|${si}`;
  const overlaps = (s, slot) => s.start < slot.end && slot.start < s.end;
  for (const s of occupied) {
    SLOTS.forEach((slot, si) => {
      if (!overlaps(s, slot)) return;
      taken.batch.add(key(s.batchId, s.day, si));
      if (s.teacherId) taken.teacher.add(key(s.teacherId, s.day, si));
      if (s.room) taken.room.add(key(s.room.toLowerCase(), s.day, si));
    });
  }
  const free = (course, day, range, room) => range.every((si) =>
    !taken.batch.has(key(course.batchId, day, si))
    && !(course.teacherId && taken.teacher.has(key(course.teacherId, day, si)))
    && !taken.room.has(key(room.toLowerCase(), day, si)));
  const book = (course, day, range, room) => range.forEach((si) => {
    taken.batch.add(key(course.batchId, day, si));
    if (course.teacherId) taken.teacher.add(key(course.teacherId, day, si));
    taken.room.add(key(room.toLowerCase(), day, si));
  });

  const byBatch = new Map();
  for (const c of courses) {
    if (!byBatch.has(c.batchId)) byBatch.set(c.batchId, []);
    byBatch.get(c.batchId).push(c);
  }
  // Each batch gets a home classroom: the highest level the first room, and so on.
  const batchOrder = [...byBatch.keys()].sort((x, y) => (byBatch.get(y)[0].level || 0) - (byBatch.get(x)[0].level || 0) || x - y);
  const home = new Map(batchOrder.map((b, i) => [b, i % classrooms.length]));

  const out = [];
  for (const batchId of shuffle(batchOrder, random)) {
    let list = byBatch.get(batchId).sort((a, b) => (a.kind === "lab") - (b.kind === "lab") || String(a.code || "").localeCompare(String(b.code || "")));
    list = shuffle(list, random);
    const dayShift = random ? Math.floor(random() * DAYS.length) : 0;
    list.forEach((course, ci) => {
      const lab = course.kind === "lab";
      const rooms = lab
        ? shuffle(labs, random)
        : [classrooms[home.get(batchId)], ...shuffle(rotate(classrooms, home.get(batchId) + 1).slice(0, classrooms.length - 1), random)];
      const ranges = lab ? shuffle(LAB_BLOCKS, random) : shuffle([[0], [1], [2], [3], [4]], random);
      const usedDays = new Set();
      for (let n = 0; n < sessionsNeeded(course); n++) {
        let placed = false;
        // Rotate the starting day per course so a batch's week stays balanced.
        for (let d = 0; d < DAYS.length * 2 && !placed; d++) {
          const day = DAYS[(dayShift + ci + n * 2 + d) % DAYS.length];
          if (usedDays.has(day) && d < DAYS.length) continue;
          for (const range of ranges) {
            const room = rooms.find((r) => free(course, day, range, r));
            if (!room) continue;
            book(course, day, range, room);
            usedDays.add(day);
            out.push({ courseId: course.id, day, start: SLOTS[range[0]].start, end: SLOTS[range[range.length - 1]].end, room });
            placed = true;
            break;
          }
        }
      }
    });
  }
  return out;
}

module.exports = { DAYS, SLOTS, DEFAULT_ROOMS, sessionsNeeded, buildTemplate, seededRandom };
