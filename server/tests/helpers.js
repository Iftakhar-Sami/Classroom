/* Tests run against a real MySQL database (DB_NAME_TEST, default
   iict_classroom_test). Each test file reseeds it from the demo data. */
process.env.DB_NAME = process.env.DB_NAME_TEST || "iict_classroom_test";
process.env.UPLOAD_DIR = process.env.UPLOAD_DIR_TEST || "uploads-test";
const request = require("supertest");
const app = require("../src/app");
const { seed } = require("../src/seed/seed");
const { sequelize } = require("../src/models");

const api = () => request(app);

async function login(email, password) {
  const res = await api().post("/api/auth/login").send({ email, password });
  if (res.status !== 200) throw new Error(`login ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token;
}
const as = (token) => ({
  get: (url) => api().get(url).set("Authorization", `Bearer ${token}`),
  post: (url, body) => api().post(url).set("Authorization", `Bearer ${token}`).send(body),
  put: (url, body) => api().put(url).set("Authorization", `Bearer ${token}`).send(body),
  patch: (url, body) => api().patch(url).set("Authorization", `Bearer ${token}`).send(body),
  del: (url) => api().delete(url).set("Authorization", `Bearer ${token}`),
  upload: (url) => api().post(url).set("Authorization", `Bearer ${token}`),
});

const accounts = {
  admin: ["admin@iict.edu", "Admin@123"],
  kamal: ["kamal.ahmed@iict.edu", "Teacher@123"],
  nadia: ["nadia.sultana@iict.edu", "Teacher@123"],
  rafi: ["2022831001@student.iict.edu", "Student@123"],
  nusrat: ["2022831002@student.iict.edu", "Student@123"],
  farhan: ["2022831005@student.iict.edu", "Student@123"],
};
async function signIn(...names) {
  const out = {};
  for (const n of names) out[n] = as(await login(...accounts[n]));
  return out;
}

const reset = () => seed({ log: () => {} });
const close = () => sequelize.close();

module.exports = { api, login, as, signIn, reset, close };
