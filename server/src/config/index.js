const path = require("path");
require("dotenv").config({ path: process.env.DOTENV_PATH || path.resolve(__dirname, "../../.env") });

const env = (key, fallback) => (process.env[key] !== undefined && process.env[key] !== "" ? process.env[key] : fallback);

const production = process.env.NODE_ENV === "production";

const jwtSecret = env("JWT_SECRET", "dev-only-secret-change-me");
if (production && (jwtSecret.startsWith("dev-only") || jwtSecret.startsWith("change-me") || jwtSecret.length < 24)) {
  throw new Error("Set JWT_SECRET to a long random string (at least 24 characters) before running in production.");
}
const adminPassword = env("ADMIN_PASSWORD", "Admin@123");
if (production && env("DEMO_DATA", "false") !== "true" && (adminPassword === "Admin@123" || adminPassword.length < 8)) {
  throw new Error("Set ADMIN_PASSWORD to your own password (8+ characters) before running in production.");
}

/* The database can come as one URL (DATABASE_URL or MYSQL_URL, e.g. from
   Railway: mysql://user:pass@host:port/name), as Railway's MYSQLHOST …
   variables, or as DB_HOST … (local). */
function dbFromUrl() {
  const raw = env("DATABASE_URL", env("MYSQL_URL", ""));
  if (!raw) return null;
  const u = new URL(raw);
  // TiDB Cloud, Aiven and PlanetScale-style URLs ask for TLS in the query.
  const q = [...u.searchParams.entries()].map(([k, v]) => `${k}=${v}`.toLowerCase()).join("&");
  return {
    ssl: /ssl|tls/.test(q) && !/ssl-?mode=disabled|ssl=false/.test(q),
    host: u.hostname, port: Number(u.port || 3306), name: decodeURIComponent(u.pathname.replace(/^\//, "")),
    user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
  };
}
const fromUrl = dbFromUrl();

module.exports = {
  production,
  port: Number(env("PORT", 4000)),
  // Only needed when the website is on another address than the API.
  clientOrigin: env("CLIENT_ORIGIN", "http://localhost:5173"),
  // The built website (client/dist) is served by the API when it exists, so
  // one service runs everything. Set CLIENT_DIST to "" to turn it off.
  clientDist: env("CLIENT_DIST", path.resolve(__dirname, "../../../client/dist")),
  demoData: env("DEMO_DATA", "false") === "true",
  // Keep a copy of every uploaded file in the database (for hosts whose disk
  // is wiped on restart, e.g. Render's free plan).
  filesInDb: env("FILES_IN_DB", "false") === "true",
  db: {
    host: fromUrl?.host ?? env("DB_HOST", env("MYSQLHOST", "localhost")),
    port: fromUrl?.port ?? Number(env("DB_PORT", env("MYSQLPORT", 3306))),
    name: fromUrl?.name ?? env("DB_NAME", env("MYSQLDATABASE", "iict_classroom")),
    user: fromUrl?.user ?? env("DB_USER", env("MYSQLUSER", "root")),
    password: fromUrl?.password ?? env("DB_PASSWORD", env("MYSQLPASSWORD", "")),
    logging: env("DB_LOGGING", "false") === "true",
    // TLS to the database: needed by hosted MySQL such as TiDB Cloud.
    // DB_SSL=true turns it on; DB_SSL_CA can hold the CA certificate (PEM
    // text or a file path) when the host's certificate isn't publicly trusted.
    ssl: env("DB_SSL", fromUrl?.ssl ? "true" : "false") === "true",
    sslCa: env("DB_SSL_CA", ""),
    // MySQL 8 users with caching_sha2_password need this on a local, non-TLS connection.
    allowPublicKeyRetrieval: env("DB_ALLOW_PUBLIC_KEY_RETRIEVAL", fromUrl || process.env.MYSQLHOST ? "true" : "false") === "true",
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: env("JWT_EXPIRES_IN", "7d"),
  },
  studentEmailDomain: env("STUDENT_EMAIL_DOMAIN", "student.iict.edu"),
  uploadDir: path.resolve(__dirname, "../..", env("UPLOAD_DIR", "uploads")),
  admin: {
    email: env("ADMIN_EMAIL", "admin@iict.edu"),
    // The demo always uses the README password, so the quick sign-in works.
    password: env("DEMO_DATA", "false") === "true" ? "Admin@123" : adminPassword,
  },
  /* IICT attendance rule: below 50% → not eligible for the exam (0 marks).
     From 50% each 5% step is one mark: 60% → 3 … 95%+ → 10. */
  attendance: { examMinimum: 50 },
};
