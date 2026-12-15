const { verify } = require("../utils/jwt");
const { User, Student } = require("../models");
const { unauthorized, forbidden } = require("../utils/httpError");
const asyncHandler = require("../utils/asyncHandler");

/* Accounts are kept in memory for a short while, so each request doesn't
   wait for a database round trip (slow when the database is far away).
   Any change to an account or a student empties the cache at once, so a
   suspension or password change still takes effect immediately. */
const CACHE_MS = 60 * 1000;
const cache = new Map(); // id → { user, at }
const clear = () => cache.clear();
for (const model of [User, Student]) {
  for (const hook of ["afterCreate", "afterUpdate", "afterDestroy", "afterSave", "afterBulkCreate", "afterBulkUpdate", "afterBulkDestroy"]) model.addHook(hook, clear);
}
async function loadUser(id) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.user;
  const user = await User.findByPk(id, { include: [{ model: Student, as: "student" }] });
  if (user) cache.set(id, { user, at: Date.now() });
  return user;
}

/* Reads the Bearer token, loads the account (see above) and sets req.user. */
const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : req.query.token;
  if (!token) throw unauthorized();
  let payload;
  try { payload = verify(token); } catch { throw unauthorized("Your session has expired. Please sign in again."); }
  const user = await loadUser(payload.sub);
  if (!user) throw unauthorized();
  if (user.status !== "active") throw forbidden("Your account is suspended. Contact the IICT office.");
  if (user.role === "student" && user.student && user.student.status !== "active") throw forbidden("Your roster entry is inactive. Contact the IICT office.");
  req.user = user;
  next();
});

/* Until a temporary password is replaced, only the auth routes work. */
const requirePasswordChanged = (req, _res, next) => {
  if (req.user.mustChangePassword) return next(forbidden("Set a new password before continuing."));
  next();
};

const authorize = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) return next(forbidden());
  next();
};

module.exports = { authenticate, authorize, requirePasswordChanged, clearAccountCache: clear };
