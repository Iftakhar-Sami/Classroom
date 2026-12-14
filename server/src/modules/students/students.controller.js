const s = require("./students.service");

module.exports = {
  list: async (req, res) => res.json(await s.list(req.query)),
  create: async (req, res) => res.status(201).json(await s.create(req.body)),
  remove: async (req, res) => { await s.remove(req.params.reg); res.status(204).end(); },
  listBatches: async (_req, res) => res.json(await s.listBatches()),
  createBatch: async (req, res) => res.status(201).json(await s.createBatch(req.user, req.body, req.file)),
  importStudents: async (req, res) => res.status(201).json(await s.importStudents(req.params.id, req.file)),
  previewBatch: async (req, res) => res.json(await s.previewBatch(req.body, req.file)),
  removalCheck: async (req, res) => res.json(await s.removalCheck(req.params.id)),
  removeBatch: async (req, res) => res.json(await s.removeBatch(req.params.id, req.body || {})),
};
