const config = require("../config");

/* University emails look like 2022831001@student.iict.edu. The first 10
   digits are the registration number. */
function regFromEmail(email) {
  const [local, domain] = String(email).trim().toLowerCase().split("@");
  if (!domain || domain !== config.studentEmailDomain.toLowerCase()) return null;
  const m = /^(\d{10})/.exec(local);
  return m ? m[1] : null;
}
const studentEmail = (reg) => `${reg}@${config.studentEmailDomain}`;

module.exports = { regFromEmail, studentEmail };
