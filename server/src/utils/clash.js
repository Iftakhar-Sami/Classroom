/* Two sessions clash when they overlap on the same day and share a room,
   a teacher or a batch. Cancelled sessions never clash. */
const overlaps = (a, b) => a.day === b.day && a.start < b.end && b.start < a.end;

function clashReasons(courseA, a, courseB, b) {
  if (!overlaps(a, b) || a.cancelled || b.cancelled) return [];
  const reasons = [];
  if (a.room.trim().toLowerCase() === b.room.trim().toLowerCase()) reasons.push(`same room (${b.room})`);
  if (courseA.teacherId && courseA.teacherId === courseB.teacherId) reasons.push("same teacher");
  if (courseA.batchId === courseB.batchId) reasons.push("same batch");
  return reasons;
}

module.exports = { overlaps, clashReasons };
