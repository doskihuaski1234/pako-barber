const c = require('../config/env');
const { toMin, toStr, now, addDays, weekday } = require('../utils/time');

/** Devuelve un mensaje si la fecha no se puede reservar, o null si es válida. */
function dateProblem(date) {
  const n = now();
  if (date < n.date) return 'No se puede reservar en una fecha pasada';
  if (date > addDays(n.date, c.windowDays)) return `Solo se reserva con ${c.windowDays} días de anticipación`;
  if (c.closedWeekdays.includes(weekday(date))) return 'La barbería está cerrada ese día';
  return null;
}

async function busyRanges(q, date, excludeId = 0) {
  const [a] = await q.query("SELECT time, end_time FROM appointments WHERE date=? AND status<>'cancelada' AND id<>?", [date, excludeId]);
  const [b] = await q.query('SELECT start_time, end_time FROM blocks WHERE date=?', [date]);
  return [...a.map((r) => [toMin(r.time), toMin(r.end_time)]), ...b.map((r) => [toMin(r.start_time), toMin(r.end_time)])];
}

function freeSlots(date, duration, busy) {
  if (dateProblem(date)) return [];
  const n = now(), out = [];
  for (let t = toMin(c.open); t + duration <= toMin(c.close); t += c.step) {
    if (date === n.date && t <= n.min) continue;
    if (!busy.some(([s, e]) => t < e && t + duration > s)) out.push(toStr(t));
  }
  return out;
}
module.exports = { dateProblem, busyRanges, freeSlots };
