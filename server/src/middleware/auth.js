const { verify } = require("../utils/jwt");
const { User, Student } = require("../models");
const { unauthorized, forbidden } = require("../utils/httpError");
const asyncHandler = require("../utils/asyncHandler");

/* Reads the Bearer token, loads the account fresh from the database (so a
   suspension or roster change takes effect at once) and sets req.user. */
const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : req.query.token;
  if (!token) throw unauthorized();
  let payload;
  try { payload = verify(token); } catch { throw unauthorized("Your session has expired. Please sign in again."); }
  const user = await User.findByPk(payload.sub, { include: [{ model: Student, as: "student" }] });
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

module.exports = { authenticate, authorize, requirePasswordChanged };
