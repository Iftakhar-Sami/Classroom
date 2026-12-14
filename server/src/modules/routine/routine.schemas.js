const { z } = require("zod");

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use HH:MM");
const slot = z.object({
  day: z.enum(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]),
  start: time, end: time,
  room: z.string().trim().min(1).max(60),
}).refine((s) => s.start < s.end, { message: "end must be after start", path: ["end"] });

module.exports = {
  id: z.object({ id: z.coerce.number().int().positive() }),
  create: z.intersection(slot, z.object({ courseId: z.number().int().positive(), force: z.boolean().default(false) })),
  update: z.intersection(slot, z.object({ force: z.boolean().default(false) })),
  check: z.intersection(slot, z.object({ courseId: z.number().int().positive(), ignoreId: z.number().int().positive().optional() })),
  cancel: z.object({ reason: z.string().trim().min(1).max(255) }),
};
