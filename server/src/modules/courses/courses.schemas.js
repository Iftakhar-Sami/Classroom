const { z } = require("zod");

const id = z.object({ id: z.coerce.number().int().positive() });

module.exports = {
  id,
  search: z.object({ q: z.string().trim().min(2, "type at least 2 letters").max(120) }),
  teacher: z.object({ teacherId: z.coerce.number().int().positive().nullable() }),
  content: z.object({
    title: z.string().trim().min(1).max(160),
    body: z.string().max(20000).default(""),
    published: z.preprocess((v) => v === "true" || v === true, z.boolean()).default(false),
  }),
  contentPatch: z.object({ published: z.boolean() }),
  publishMany: z.object({ ids: z.array(z.number().int().positive()).min(1) }),
};
