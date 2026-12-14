const s = require("./courses.service");

module.exports = {
  list: async (req, res) => res.json(await s.list(req.user)),
  search: async (req, res) => res.json(await s.search(req.user, req.query.q)),
  get: async (req, res) => res.json(await s.getOne(req.user, req.params.id)),
  setTeacher: async (req, res) => res.json(await s.setTeacher(req.user, req.params.id, req.body.teacherId)),
  addContent: async (req, res) => res.status(201).json(await s.addContent(req.user, req.params.id, req.body, req.file)),
  publishMany: async (req, res) => res.json(await s.publishMany(req.user, req.params.id, req.body.ids)),
  patchContent: async (req, res) => res.json(await s.setContentPublished(req.user, req.params.id, req.body.published)),
  contentFile: async (req, res) => { const f = await s.contentFile(req.user, req.params.id); res.download(f.path, f.name); },
};
