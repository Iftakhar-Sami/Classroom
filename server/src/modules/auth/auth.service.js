const bcrypt = require("bcryptjs");
const { User, Student, Batch } = require("../../models");
const { sign } = require("../../utils/jwt");
const { regFromEmail } = require("../../utils/studentEmail");
const { levelLabel } = require("../../utils/levels");
const { badRequest, unauthorized, forbidden, conflict } = require("../../utils/httpError");
const config = require("../../config");

const hash = (pw) => bcrypt.hash(pw, 10);

/* What the client gets about the signed-in account. */
async function profile(user) {
  const out = {
    id: user.id, name: user.name, email: user.email, role: user.role, status: user.status,
    designation: user.designation, mustChangePassword: user.mustChangePassword,
  };
  if (user.role === "student") {
    const st = await Student.findByPk(user.studentReg, { include: [{ model: Batch, as: "batch" }] });
    out.reg = user.studentReg;
    out.batch = st?.batch?.name || null;
    out.batchId = st?.batchId || null;
    out.level = st?.batch?.currentLevel || null;
    out.levelLabel = st?.batch ? (st.batch.status === "graduated" ? "Graduated" : levelLabel(st.batch.currentLevel)) : null;
    out.onRoster = !!st;
  }
  return out;
}

async function login({ email, password }) {
  const user = await User.scope("withPassword").findOne({ where: { email } });
  // Same message for unknown email and wrong password.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw unauthorized("Wrong email or password.");
  if (user.status !== "active") throw forbidden("Your account is suspended. Contact the IICT office.");
  if (user.role === "student") {
    const st = await Student.findByPk(user.studentReg);
    if (st && st.status !== "active") throw forbidden("Your roster entry is inactive. Contact the IICT office.");
  }
  user.lastLoginAt = new Date();
  await user.save();
  return { token: sign(user), user: await profile(user) };
}

/* Students open their own account with their university email. The reg
   number comes from the email. Students already in a batch get their name
   from it; anyone else can still sign up and send join requests, which the
   course teacher decides on. */
async function activateStudent({ email, name, password }) {
  const reg = regFromEmail(email);
  if (!reg) throw badRequest(`Use your university email: your 10-digit registration number @${config.studentEmailDomain}.`);
  if (await User.findOne({ where: { email } })) throw conflict("An account with this email already exists. Sign in instead.");
  if (await User.findOne({ where: { studentReg: reg } })) throw conflict("This registration number already has an account.");
  const st = await Student.findByPk(reg);
  if (st && st.status !== "active") throw forbidden("Your roster entry is inactive. Contact the IICT office.");
  if (!st && !name) throw badRequest("You're not on the IICT roster yet, so enter your full name.");
  const user = await User.create({
    name: st ? st.name : name, email, role: "student", studentReg: reg,
    passwordHash: await hash(password), mustChangePassword: false,
  });
  return { token: sign(user), user: await profile(user) };
}

async function changePassword(user, { currentPassword, newPassword }) {
  const full = await User.scope("withPassword").findByPk(user.id);
  if (!(await bcrypt.compare(currentPassword, full.passwordHash))) throw badRequest("Your current password is wrong.");
  if (currentPassword === newPassword) throw badRequest("Pick a password different from the current one.");
  full.passwordHash = await hash(newPassword);
  full.mustChangePassword = false;
  await full.save();
  return { user: await profile(full) };
}

module.exports = { hash, profile, login, activateStudent, changePassword };
