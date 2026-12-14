const path = require("path");
require("dotenv").config({ path: process.env.DOTENV_PATH || path.resolve(__dirname, "../../.env") });

const env = (key, fallback) => (process.env[key] !== undefined && process.env[key] !== "" ? process.env[key] : fallback);

const jwtSecret = env("JWT_SECRET", "dev-only-secret-change-me");
if (process.env.NODE_ENV === "production" && (jwtSecret.startsWith("dev-only") || jwtSecret.startsWith("change-me"))) {
  throw new Error("Set JWT_SECRET to a long random string before running in production.");
}

module.exports = {
  port: Number(env("PORT", 4000)),
  clientOrigin: env("CLIENT_ORIGIN", "http://localhost:5173"),
  db: {
    host: env("DB_HOST", "localhost"),
    port: Number(env("DB_PORT", 3306)),
    name: env("DB_NAME", "iict_classroom"),
    user: env("DB_USER", "root"),
    password: env("DB_PASSWORD", ""),
    logging: env("DB_LOGGING", "false") === "true",
    // MySQL 8 users with caching_sha2_password need this on a local, non-TLS connection.
    allowPublicKeyRetrieval: env("DB_ALLOW_PUBLIC_KEY_RETRIEVAL", "false") === "true",
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: env("JWT_EXPIRES_IN", "7d"),
  },
  studentEmailDomain: env("STUDENT_EMAIL_DOMAIN", "student.iict.edu"),
  uploadDir: path.resolve(__dirname, "../..", env("UPLOAD_DIR", "uploads")),
  admin: {
    email: env("ADMIN_EMAIL", "admin@iict.edu"),
    password: env("ADMIN_PASSWORD", "Admin@123"),
  },
  /* IICT attendance rule: below 50% → not eligible for the exam (0 marks).
     From 50% each 5% step is one mark: 60% → 3 … 95%+ → 10. */
  attendance: { examMinimum: 50 },
};
