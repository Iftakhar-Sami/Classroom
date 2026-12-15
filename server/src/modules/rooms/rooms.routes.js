/* The institute's room list (IICT office). Teachers read it to pick a room
   for an extra session. */
const router = require("express").Router();
const { z } = require("zod");
const a = require("../../utils/asyncHandler");
const validate = require("../../middleware/validate");
const { authorize } = require("../../middleware/auth");
const { Room, ClassSession, Course } = require("../../models");
const { activeSemester } = require("../shared/access");
const { conflict, notFound } = require("../../utils/httpError");

const roomBody = z.object({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(["classroom", "lab"]).default("classroom"),
});
const id = z.object({ id: z.coerce.number().int().positive() });

/* Natural order: "Room 9" before "Room 10". */
const byName = (x, y) => x.name.localeCompare(y.name, undefined, { numeric: true, sensitivity: "base" });

async function list() {
  const [rooms, sem] = await Promise.all([Room.findAll(), activeSemester()]);
  // How many classes of the running semester use each room.
  const sessions = sem ? await ClassSession.findAll({ attributes: ["room"], where: { cancelled: false }, include: [{ model: Course, as: "course", attributes: [], where: { semesterId: sem.id } }] }) : [];
  const count = new Map();
  for (const s of sessions) count.set(s.room.toLowerCase(), (count.get(s.room.toLowerCase()) || 0) + 1);
  return rooms.sort(byName).map((r) => ({ id: r.id, name: r.name, kind: r.kind, sessions: count.get(r.name.toLowerCase()) || 0 }));
}

router.get("/", authorize("admin", "teacher"), a(async (_req, res) => res.json(await list())));
router.post("/", authorize("admin"), validate({ body: roomBody }), a(async (req, res) => {
  if (await Room.findOne({ where: { name: req.body.name } })) throw conflict(`${req.body.name} is already in the list.`);
  const r = await Room.create(req.body);
  res.status(201).json({ id: r.id, name: r.name, kind: r.kind, sessions: 0 });
}));
/* Removing a room keeps the classes already booked in it; they keep the
   room's name until they are moved. */
router.delete("/:id", authorize("admin"), validate({ params: id }), a(async (req, res) => {
  const r = await Room.findByPk(req.params.id);
  if (!r) throw notFound("Room not found.");
  await r.destroy();
  res.status(204).end();
}));

module.exports = { router, list };
