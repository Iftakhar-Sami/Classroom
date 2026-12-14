const { HttpError } = require("../utils/httpError");

const notFoundHandler = (req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.path}` });

function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err.name === "SequelizeUniqueConstraintError") return res.status(409).json({ error: "That record already exists." });
  if (err.name === "SequelizeValidationError") return res.status(400).json({ error: err.errors[0]?.message || "Invalid data." });
  if (err.name === "SequelizeForeignKeyConstraintError") return res.status(400).json({ error: "A linked record does not exist." });
  if (err.name === "MulterError") return res.status(400).json({ error: err.message });
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
}

module.exports = { notFoundHandler, errorHandler };
