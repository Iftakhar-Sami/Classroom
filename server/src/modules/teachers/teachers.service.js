const { User, Course } = require("../../models");
const { hash } = require("../auth/auth.service");
const { genTempPassword } = require("../../utils/classCode");
const { notFound, conflict } = require("../../utils/httpError");

const serialize = (t) => ({
  id: t.id, name: t.name, email: t.email, designation: t.designation, status: t.status,
  mustReset: t.mustChangePassword, lastLoginAt: t.lastLoginAt,
});

async function find(id) {
  const t = await User.findOne({ where: { id, role: "teacher" } });
  if (!t) throw notFound("Teacher not found.");
  return t;
}

const list = async () => (await User.findAll({ where: { role: "teacher" }, order: [["name", "ASC"]] })).map(serialize);

/* The admin opens the account; the server always generates the first
   password, shown once. The teacher must change it at first sign-in. */
async function create({ name, email, designation }) {
  if (await User.findOne({ where: { email } })) throw conflict("An account with this email already exists.");
  const plain = genTempPassword();
  const t = await User.create({ name, email, designation, role: "teacher", passwordHash: await hash(plain), mustChangePassword: true });
  return { teacher: serialize(t), password: plain };
}

async function update(id, data) {
  const t = await find(id);
  if (data.email && data.email !== t.email && (await User.findOne({ where: { email: data.email } }))) throw conflict("An account with this email already exists.");
  await t.update(data);
  return serialize(t);
}

/* A forgotten password is replaced by a new generated one. */
async function regeneratePassword(id) {
  const t = await find(id);
  const plain = genTempPassword();
  await t.update({ passwordHash: await hash(plain), mustChangePassword: true });
  return { teacher: serialize(t), password: plain };
}

async function remove(id) {
  const t = await find(id);
  await Course.update({ teacherId: null }, { where: { teacherId: id } });
  await t.destroy();
}

module.exports = { list, create, update, regeneratePassword, remove, serialize };
