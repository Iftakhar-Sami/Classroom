const s = require("./teachers.service");

module.exports = {
  list: async (_req, res) => res.json(await s.list()),
  create: async (req, res) => res.status(201).json(await s.create(req.body)),
  update: async (req, res) => res.json(await s.update(req.params.id, req.body)),
  regeneratePassword: async (req, res) => res.json(await s.regeneratePassword(req.params.id)),
  remove: async (req, res) => { await s.remove(req.params.id); res.status(204).end(); },
};
