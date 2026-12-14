const { z } = require("zod");

const id = z.object({ id: z.coerce.number().int().positive() });

module.exports = {
  id,
  create: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email(),
    designation: z.string().trim().max(60).default("Lecturer"),
  }).strict(),
  update: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().toLowerCase().email().optional(),
    designation: z.string().trim().max(60).optional(),
    status: z.enum(["active", "suspended"]).optional(),
  }),
};
