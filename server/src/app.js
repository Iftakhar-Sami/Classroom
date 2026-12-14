const express = require("express");
const cors = require("cors");
const config = require("./config");
const routes = require("./routes");
const { notFoundHandler, errorHandler } = require("./middleware/error");

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: config.clientOrigin.split(",") }));
app.use(express.json({ limit: "1mb" }));
app.use("/api", routes);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
