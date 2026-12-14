/* How Midterm 1 and Midterm 2 (each out of 20) become one midterm mark.
   - best: the better of the two
   - average: the mean of the two
   - weighted: bestWeight % of the better one plus the rest of the other one
     (the heavier weight always goes to the better one, so bestWeight ≥ 50) */
const METHODS = ["best", "average", "weighted"];

function midtermScore(m1, m2, method = "best", bestWeight = 60) {
  const a = Number(m1) || 0;
  const b = Number(m2) || 0;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  let v;
  if (method === "average") v = (a + b) / 2;
  else if (method === "weighted") {
    const w = Math.min(100, Math.max(50, Number(bestWeight) || 50));
    v = (hi * w + lo * (100 - w)) / 100;
  } else v = hi;
  return Math.round(v * 10) / 10;
}

module.exports = { METHODS, midtermScore };
