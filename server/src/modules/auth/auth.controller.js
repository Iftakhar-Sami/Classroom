const service = require("./auth.service");

module.exports = {
  login: async (req, res) => res.json(await service.login(req.body)),
  activate: async (req, res) => res.status(201).json(await service.activateStudent(req.body)),
  changePassword: async (req, res) => res.json(await service.changePassword(req.user, req.body)),
  me: async (req, res) => res.json({ user: await service.profile(req.user) }),
};
