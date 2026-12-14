const jwt = require("jsonwebtoken");
const config = require("../config");

const sign = (user) => jwt.sign({ sub: user.id, role: user.role }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
const verify = (token) => jwt.verify(token, config.jwt.secret);

module.exports = { sign, verify };
