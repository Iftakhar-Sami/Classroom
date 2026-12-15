const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const compression = require("compression");
const config = require("./config");
const routes = require("./routes");
const { notFoundHandler, errorHandler } = require("./middleware/error");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(cors({ origin: config.clientOrigin.split(",").map((o) => o.trim()) }));
// gzip for the website and the JSON lists (about 4× smaller over the network).
app.use(compression());
app.use(express.json({ limit: "1mb" }));
// While the server is still preparing the database (first start, demo
// data), the API answers "starting up" instead of half-made data.
app.locals.ready = true;
app.use("/api", (req, res, next) => {
  if (app.locals.ready || req.path === "/auth/demo") return next();
  res.status(503).json({ error: "The server is starting up (preparing the database). Try again in a minute." });
});
app.use("/api", routes);

// One service: the built website is served from the same address as the API.
const index = config.clientDist && path.join(config.clientDist, "index.html");
if (index && fs.existsSync(index)) {
  app.use(express.static(config.clientDist, { index: false, maxAge: "7d", setHeaders: (res, file) => { if (file.endsWith(".html")) res.setHeader("Cache-Control", "no-cache"); } }));
  app.get(/^\/(?!api\/).*/, (_req, res) => { res.setHeader("Cache-Control", "no-cache"); res.sendFile(index); });
}

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
