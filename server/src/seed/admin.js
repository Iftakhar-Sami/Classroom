const { User, Room } = require("../models");
const { DEFAULT_ROOMS } = require("../utils/routineTemplate");
const { hash } = require("../modules/auth/auth.service");
const config = require("../config");

/* Makes sure the IICT office (admin) account exists, from ADMIN_EMAIL and
   ADMIN_PASSWORD. It is created once; change the password after first sign-in. */
async function ensureAdmin() {
  const existing = await User.findOne({ where: { role: "admin" } });
  if (existing) return existing;
  const admin = await User.create({
    name: "IICT Office", email: config.admin.email.toLowerCase(), role: "admin",
    passwordHash: await hash(config.admin.password), mustChangePassword: false,
  });
  console.log(`Created admin account ${admin.email}`);
  return admin;
}

/* A new database starts with the default room list, so the first routine
   can be generated. The office edits the list from the Routine page. */
async function ensureRooms() {
  if (await Room.count()) return;
  await Room.bulkCreate([
    ...DEFAULT_ROOMS.classrooms.map((name) => ({ name, kind: "classroom" })),
    ...DEFAULT_ROOMS.labs.map((name) => ({ name, kind: "lab" })),
  ]);
}

module.exports = { ensureAdmin, ensureRooms };
