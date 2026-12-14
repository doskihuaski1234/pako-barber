require('dotenv').config();
const express = require('express'), cors = require('cors'), mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const app = express(); app.use(cors()); app.use(express.json());
const e = process.env;
const db = mysql.createPool({ host: e.DB_HOST || 'localhost', user: e.DB_USER || 'root', password: e.DB_PASS || '', database: e.DB_NAME || 'pako_barber', dateStrings: true });
const SECRET = e.JWT_SECRET || 'cambiar', OPEN = e.OPEN_HOUR || '09:00', CLOSE = e.CLOSE_HOUR || '18:00', STEP = 30;
const toMin = t => { const [h, m] = t.split(':'); return +h * 60 + +m; };
const toStr = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const wrap = f => (req, res) => f(req, res).catch(err => { console.error(err); res.status(500).json({ error: 'Error del servidor' }); });
const auth = (req, res, next) => { try { jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET); next(); } catch { res.status(401).json({ error: 'No autorizado' }); } };

async function freeSlots(date, duration) {
  const [appts] = await db.query("SELECT a.time, s.duration FROM appointments a JOIN services s ON s.id=a.service_id WHERE a.date=? AND a.status<>'cancelada'", [date]);
  const [blocks] = await db.query('SELECT start_time, end_time FROM blocks WHERE date=?', [date]);
  const busy = [...appts.map(a => [toMin(a.time), toMin(a.time) + a.duration]), ...blocks.map(b => [toMin(b.start_time), toMin(b.end_time)])];
  const now = new Date(), isToday = date === now.toLocaleDateString('en-CA'), nowMin = now.getHours() * 60 + now.getMinutes();
  const out = [];
  for (let t = toMin(OPEN); t + duration <= toMin(CLOSE); t += STEP)
    if (!(isToday && t <= nowMin) && !busy.some(([s, en]) => t < en && t + duration > s)) out.push(toStr(t));
  return out;
}

// ---- Públicas ----
app.get('/api/services', wrap(async (_, res) => res.json((await db.query('SELECT * FROM services WHERE active=1 ORDER BY id'))[0])));
app.get('/api/slots', wrap(async (req, res) => {
  const [[s]] = await db.query('SELECT duration FROM services WHERE id=?', [req.query.serviceId]);
  if (!s || !req.query.date) return res.status(400).json({ error: 'Datos inválidos' });
  res.json(await freeSlots(req.query.date, s.duration));
}));
app.post('/api/appointments', wrap(async (req, res) => {
  const { serviceId, name, phone, date, time } = req.body;
  if (!serviceId || !name?.trim() || !phone?.trim() || !date || !time) return res.status(400).json({ error: 'Completa todos los campos' });
  const [[s]] = await db.query('SELECT duration FROM services WHERE id=? AND active=1', [serviceId]);
  if (!s || !(await freeSlots(date, s.duration)).includes(time.slice(0, 5))) return res.status(409).json({ error: 'Ese horario ya no está disponible' });
  await db.query('INSERT INTO appointments (service_id, client_name, phone, date, time) VALUES (?,?,?,?,?)', [serviceId, name.trim(), phone.trim(), date, time]);
  res.status(201).json({ ok: true });
}));
app.post('/api/login', wrap(async (req, res) => {
  const [[a]] = await db.query('SELECT * FROM admins WHERE username=?', [req.body.username]);
  if (!a || !(await bcrypt.compare(req.body.password || '', a.password_hash))) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
  res.json({ token: jwt.sign({ id: a.id }, SECRET, { expiresIn: '12h' }) });
}));

// ---- Panel (protegidas) ----
app.get('/api/admin/appointments', auth, wrap(async (req, res) => res.json((await db.query(
  `SELECT a.id, a.client_name, a.phone, a.date, a.time, a.status, s.name service, s.duration FROM appointments a
   JOIN services s ON s.id=a.service_id WHERE a.date=? ORDER BY a.time`, [req.query.date]))[0])));
app.patch('/api/admin/appointments/:id', auth, wrap(async (req, res) => {
  await db.query('UPDATE appointments SET status=? WHERE id=?', [req.body.status, req.params.id]); res.json({ ok: true });
}));
app.get('/api/admin/services', auth, wrap(async (_, res) => res.json((await db.query('SELECT * FROM services ORDER BY id'))[0])));
app.post('/api/admin/services', auth, wrap(async (req, res) => {
  const { name, price, duration } = req.body;
  await db.query('INSERT INTO services (name, price, duration) VALUES (?,?,?)', [name, price, duration]); res.status(201).json({ ok: true });
}));
app.put('/api/admin/services/:id', auth, wrap(async (req, res) => {
  const { name, price, duration, active } = req.body;
  await db.query('UPDATE services SET name=?, price=?, duration=?, active=? WHERE id=?', [name, price, duration, active ? 1 : 0, req.params.id]); res.json({ ok: true });
}));
app.get('/api/admin/blocks', auth, wrap(async (req, res) => res.json((await db.query('SELECT * FROM blocks WHERE date>=? ORDER BY date, start_time', [req.query.from]))[0])));
app.post('/api/admin/blocks', auth, wrap(async (req, res) => {
  const { date, start_time, end_time, reason } = req.body;
  if (!date || !start_time || !end_time || toMin(end_time) <= toMin(start_time)) return res.status(400).json({ error: 'Revisa la fecha y las horas' });
  await db.query('INSERT INTO blocks (date, start_time, end_time, reason) VALUES (?,?,?,?)', [date, start_time, end_time, reason || null]); res.status(201).json({ ok: true });
}));
app.delete('/api/admin/blocks/:id', auth, wrap(async (req, res) => { await db.query('DELETE FROM blocks WHERE id=?', [req.params.id]); res.json({ ok: true }); }));

(async () => {
  const [[row]] = await db.query('SELECT COUNT(*) n FROM admins');
  if (!row.n) { await db.query('INSERT INTO admins (username, password_hash) VALUES (?,?)', [e.ADMIN_USER || 'pako', await bcrypt.hash(e.ADMIN_PASS || 'cambiar123', 10)]); console.log('Administrador creado'); }
  app.listen(e.PORT || 4000, () => console.log('API Pako Barber en puerto ' + (e.PORT || 4000)));
})();
