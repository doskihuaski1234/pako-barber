const crypto = require('crypto');
const pool = require('../db/pool');
const { HttpError } = require('../utils/errors');
const { toMin, toStr, now } = require('../utils/time');
const { dateProblem, busyRanges, freeSlots } = require('./schedule');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => 'PB-' + Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
const newPersonalCode = () => 'PC-' + crypto.randomBytes(10).toString('hex').toUpperCase();
const hashPersonalCode = (code) => crypto.createHash('sha256').update(code).digest('hex');

/** Serializa las operaciones sobre un mismo día (evita reservas simultáneas solapadas). */
const ensureDay = (date) => pool.query('INSERT IGNORE INTO day_locks (day) VALUES (?)', [date]); // fuera de la transacción: evita deadlocks
const lockDay = (conn, date) => conn.query('SELECT day FROM day_locks WHERE day=? FOR UPDATE', [date]);

async function availableSlots(date, serviceId) {
  const [[s]] = await pool.query('SELECT duration FROM services WHERE id=? AND active=1', [serviceId]);
  if (!s) throw new HttpError(404, 'Servicio no disponible');
  return freeSlots(date, s.duration, await busyRanges(pool, date));
}

async function create({ serviceId, name, phone, personalCode, date, time }) {
  await ensureDay(date);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await lockDay(conn, date);
    const [[s]] = await conn.query('SELECT id, name, price, duration FROM services WHERE id=? AND active=1', [serviceId]);
    if (!s) throw new HttpError(404, 'Servicio no disponible');
    const problem = dateProblem(date);
    if (problem) throw new HttpError(409, problem);
    if (!freeSlots(date, s.duration, await busyRanges(conn, date)).includes(time)) throw new HttpError(409, 'Ese horario ya no está disponible');
    let client, issuedPersonalCode = personalCode || null;
    if (personalCode) {
      [[client]] = await conn.query('SELECT id, name, phone FROM clients WHERE booking_code_hash=? FOR UPDATE', [hashPersonalCode(personalCode)]);
      if (!client) throw new HttpError(404, 'Código personal no válido');
      name = client.name;
      phone = client.phone;
    } else {
      const [c] = await conn.query('INSERT INTO clients (name, phone) VALUES (?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), id=LAST_INSERT_ID(id)', [name, phone]);
      [[client]] = await conn.query('SELECT id, name, phone, booking_code_hash FROM clients WHERE id=? FOR UPDATE', [c.insertId]);
      name = client.name;
      phone = client.phone;
      if (!client.booking_code_hash) {
        issuedPersonalCode = newPersonalCode();
        await conn.query('UPDATE clients SET booking_code_hash=? WHERE id=?', [hashPersonalCode(issuedPersonalCode), client.id]);
      } else {
        issuedPersonalCode = null;
      }
    }
    const [[{ n }]] = await conn.query("SELECT COUNT(*) n FROM appointments WHERE phone=? AND status IN ('pendiente','confirmada') AND date>=?", [phone, now().date]);
    if (n >= 3) throw new HttpError(429, 'Ya tienes 3 citas activas. Cancela una para reservar otra');
    let code;
    for (let i = 0; i < 5 && !code; i++) {
      const candidate = newCode();
      const [[x]] = await conn.query('SELECT 1 x FROM appointments WHERE code=?', [candidate]);
      if (!x) code = candidate;
    }
    await conn.query(
      'INSERT INTO appointments (service_id, client_id, client_name, phone, date, time, end_time, price, code) VALUES (?,?,?,?,?,?,?,?,?)',
      [s.id, client.id, name, phone, date, time, toStr(toMin(time) + s.duration), s.price, code]);
    await conn.commit();
    return { code, personalCode: issuedPersonalCode, service: s.name, price: s.price, duration: s.duration, date, time, name };
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
}

const SELECT = `SELECT a.id, a.code, a.client_name name, a.phone, a.date, a.time, a.end_time, a.status, a.price, s.name service, s.duration
  FROM appointments a JOIN services s ON s.id=a.service_id`;

async function find(code, phone) {
  const [[a]] = await pool.query(SELECT + ' WHERE a.code=? AND a.phone=?', [String(code).trim().toUpperCase(), phone]);
  if (!a) throw new HttpError(404, 'No encontramos una reservación con esos datos');
  return a;
}

async function cancel(code, phone) {
  const a = await find(code, phone);
  if (!['pendiente', 'confirmada'].includes(a.status)) throw new HttpError(409, `La reservación ya está ${a.status}`);
  const n = now();
  if (a.date < n.date || (a.date === n.date && toMin(a.time) <= n.min)) throw new HttpError(409, 'La cita ya pasó, no se puede cancelar');
  await pool.query("UPDATE appointments SET status='cancelada' WHERE id=?", [a.id]);
  await pool.query("INSERT INTO appointment_history (appointment_id, from_status, to_status, note) VALUES (?,?,?,'Cancelada por el cliente')", [a.id, a.status, 'cancelada']);
  return { ...a, status: 'cancelada' };
}
module.exports = { availableSlots, create, find, cancel, ensureDay, lockDay, SELECT };
