const crypto = require("crypto");

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randomChars = (n) => Array.from(crypto.randomBytes(n), (b) => ALPHABET[b % ALPHABET.length]).join("");

const genClassCode = (code) => `${(code || "CRS").replace(/\s/g, "").toUpperCase()}-${randomChars(4)}`;
const genTempPassword = () => randomChars(10);

module.exports = { genClassCode, genTempPassword };
