const { z } = require("zod");

const password = z.string().min(8, "must be at least 8 characters").max(72);

module.exports = {
  login: z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) }),
  activate: z.object({
    email: z.string().trim().toLowerCase().email(),
    name: z.string().trim().min(2).max(120).optional(),
    password,
  }),
  changePassword: z.object({ currentPassword: z.string().min(1).max(72), newPassword: password }),
  password,
};
