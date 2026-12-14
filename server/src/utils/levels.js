/* Semester levels of the programme: 1st to 8th. The 8th is the internship (plus the viva voce). */
const MAX_LEVEL = 8;
const INTERNSHIP_LEVEL = 8;
const INTERNSHIP_CREDITS = 18;

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
const levelLabel = (n) => `${ordinal(n)} semester`;

module.exports = { MAX_LEVEL, INTERNSHIP_LEVEL, INTERNSHIP_CREDITS, ordinal, levelLabel };
