const router = require('express').Router();
const pool = require('../db/pool');
const bookings = require('../services/bookings');
const { dateProblem } = require('../services/schedule');
const { now, toMin } = require('../utils/time');
const { open, close, step } = require('../config/env');
const { ah, HttpError } = require('../utils/errors');
const v = require('../utils/validate');

const STATUSES = ['pendiente', 'confirmada', 'completada', 'cancelada'];
const NEXT = { pendiente: ['confirmada', 'completada', 'cancelada'], confirmada: ['completada', 'cancelada'], completada: [], cancelada: [] };

router.get('/appointments', ah(async (req, res) => {
  const w = [], p = [];
  const { date, from, to, status, q } = req.query;
  if (date) { w.push('a.date=?'); p.push(v.date(date)); }
  if (from) { w.push('a.date>=?'); p.push(v.date(from)); }
  if (to) { w.push('a.date<=?'); p.push(v.date(to)); }
  if (status) { w.push('a.status=?'); p.push(v.oneOf(status, STATUSES, 'Estado')); }
  if (q) { const s = `%${v.str(String(q), 'Búsqueda', { max: 60 })}%`; w.push('(a.client_name LIKE ? OR a.phone LIKE ? OR a.code LIKE ?)'); p.push(s, s, s); }
  const [rows] = await pool.query(`${bookings.SELECT} ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY a.date DESC, a.time DESC LIMIT 500`, p);
  res.json(rows);
}));

router.get('/appointments/:id', ah(async (req, res) => {
  const id = v.int(req.params.id, 'Id');
  const [[a]] = await pool.query(`${bookings.SELECT} WHERE a.id=?`, [id]);
  if (!a) throw new HttpError(404, 'Cita no encontrada');
  const [history] = await pool.query('SELECT h.from_status, h.to_status, h.note, h.created_at, ad.username admin FROM appointment_history h LEFT JOIN admins ad ON ad.id=h.admin_id WHERE h.appointment_id=? ORDER BY h.id', [id]);
  res.json({ ...a, history });
}));

router.patch('/appointments/:id', ah(async (req, res) => {
  const id = v.int(req.params.id, 'Id'), to = v.oneOf(req.body?.status, STATUSES, 'Estado');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[a]] = await conn.query('SELECT id, status, date FROM appointments WHERE id=? FOR UPDATE', [id]);
    if (!a) throw new HttpError(404, 'Cita no encontrada');
    if (!NEXT[a.status].includes(to)) throw new HttpError(409, `No se puede pasar de ${a.status} a ${to}`);
    if (to === 'completada' && a.date > now().date) throw new HttpError(409, 'No se puede completar una cita futura');
    await conn.query('UPDATE appointments SET status=? WHERE id=?', [to, id]);
    await conn.query('INSERT INTO appointment_history (appointment_id, from_status, to_status, admin_id) VALUES (?,?,?,?)', [id, a.status, to, req.admin.id]);
    await conn.commit();
    res.json({ ok: true, status: to });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

router.get('/calendar', ah(async (req, res) => {
  const from = v.date(req.query.from, 'Desde'), to = v.date(req.query.to, 'Hasta');
  if (to < from) throw new HttpError(400, 'Rango inválido');
  const [appointments] = await pool.query(`${bookings.SELECT} WHERE a.date BETWEEN ? AND ? AND a.status<>'cancelada' ORDER BY a.date, a.time`, [from, to]);
  const [blocks] = await pool.query('SELECT id, date, start_time, end_time, reason FROM blocks WHERE date BETWEEN ? AND ? ORDER BY date, start_time', [from, to]);
  res.json({ appointments, blocks, open, close, step });
}));

router.get('/blocks', ah(async (req, res) =>
  res.json((await pool.query('SELECT id, date, start_time, end_time, reason FROM blocks WHERE date>=? ORDER BY date, start_time', [v.date(req.query.from || now().date, 'Desde')]))[0])));

router.post('/blocks', ah(async (req, res) => {
  const b = req.body || {};
  const date = v.date(b.date), start = v.time(b.start_time, 'Hora inicial'), end = v.time(b.end_time, 'Hora final'), reason = v.optStr(b.reason, 'Motivo', 120);
  if (toMin(end) <= toMin(start)) throw new HttpError(400, 'La hora final debe ser posterior a la inicial');
  if (date < now().date) throw new HttpError(400, 'No se puede bloquear una fecha pasada');
  await bookings.ensureDay(date);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await bookings.lockDay(conn, date);
    const [clash] = await conn.query("SELECT code, time FROM appointments WHERE date=? AND status IN ('pendiente','confirmada') AND time < ? AND end_time > ?", [date, end, start]);
    if (clash.length) throw new HttpError(409, `El bloqueo choca con ${clash.length} cita(s) activa(s): ${clash.map((c) => `${c.code} (${c.time.slice(0, 5)})`).join(', ')}. Cancélalas o reprograma primero.`);
    const [r] = await conn.query('INSERT INTO blocks (date, start_time, end_time, reason) VALUES (?,?,?,?)', [date, start, end, reason]);
    await conn.commit();
    res.status(201).json({ id: r.insertId });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));
router.delete('/blocks/:id', ah(async (req, res) => {
  const [r] = await pool.query('DELETE FROM blocks WHERE id=?', [v.int(req.params.id, 'Id')]);
  if (!r.affectedRows) throw new HttpError(404, 'Bloqueo no encontrado');
  res.json({ ok: true });
}));
module.exports = router;
