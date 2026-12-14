const s = require("./routine.service");

module.exports = {
  view: async (req, res) => res.json(await s.view(req.user)),
  generate: async (req, res) => res.json(await s.regenerate(req.user, { seed: req.body?.seed })),
  publish: async (req, res) => res.json(await s.publish(req.user)),
  pdf: async (req, res) => {
    const f = await s.draftPdf(req.user);
    res.download(f.path, f.name, () => require("fs").rm(f.path, { force: true }, () => {}));
  },
  check: async (req, res) => res.json({ clashes: await s.check(req.body) }),
  create: async (req, res) => res.status(201).json(await s.create(req.user, req.body)),
  update: async (req, res) => res.json(await s.update(req.user, req.params.id, req.body)),
  remove: async (req, res) => { await s.remove(req.user, req.params.id); res.status(204).end(); },
  cancel: async (req, res) => res.json(await s.setCancelled(req.user, req.params.id, true, req.body.reason)),
  reinstate: async (req, res) => res.json(await s.setCancelled(req.user, req.params.id, false)),
  hide: async (req, res) => { await s.setHidden(req.user, req.params.id, true); res.status(204).end(); },
  unhide: async (req, res) => { await s.setHidden(req.user, req.params.id, false); res.status(204).end(); },
};
