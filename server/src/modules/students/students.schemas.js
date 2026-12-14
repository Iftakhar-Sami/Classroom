const { z } = require("zod");

const reg = z.string().trim().regex(/^\d{10}$/, "must be 10 digits");

module.exports = {
  reg: z.object({ reg }),
  id: z.object({ id: z.coerce.number().int().positive() }),
  list: z.object({ batchId: z.coerce.number().int().positive().optional() }),
  create: z.object({ reg, name: z.string().trim().min(2).max(120), batchId: z.coerce.number().int().positive() }),
  batch: z.object({
    name: z.string().trim().min(1).max(40),
    session: z.string().trim().regex(/^\d{4}-\d{2}$/, "use the form 2025-26"),
    confirm: z.string().trim().max(40).optional(),
  }),
  confirm: z.object({ confirm: z.string().trim().max(40).optional() }).default({}),
};
