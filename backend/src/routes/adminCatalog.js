const router = require('express').Router();
const pool = require('../db/pool');
const stats = require('../services/stats');
const { ah, HttpError } = require('../utils/errors');
const v = require('../utils/validate');

const parseService = (b = {}) => ({
  name: v.str(b.name, 'Nombre', { max: 80 }), description: v.optStr(b.description, 'Descripción', 255),
  price: v.money(b.price, 'Precio'), duration: v.int(b.duration, 'Duración', { min: 5, max: 480 }),
});

router.get('/services', ah(async (req, res) => res.json((await pool.query('SELECT * FROM services ORDER BY active DESC, id'))[0])));
router.post('/services', ah(async (req, res) => {
  const s = parseService(req.body);
  const [r] = await pool.query('INSERT INTO services (name, description, price, duration) VALUES (?,?,?,?)', [s.name, s.description, s.price, s.duration]);
  res.status(201).json({ id: r.insertId });
}));
router.put('/services/:id', ah(async (req, res) => {
  const s = parseService(req.body), active = req.body.active === undefined ? 1 : req.body.active ? 1 : 0;
  const [r] = await pool.query('UPDATE services SET name=?, description=?, price=?, duration=?, active=? WHERE id=?', [s.name, s.description, s.price, s.duration, active, v.int(req.params.id, 'Id')]);
  if (!r.affectedRows) throw new HttpError(404, 'Servicio no encontrado');
  res.json({ ok: true }); // los precios históricos no cambian: cada cita guarda su precio
}));
router.delete('/services/:id', ah(async (req, res) => {
  const id = v.int(req.params.id, 'Id');
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM appointments WHERE service_id=?', [id]);
  if (n) { await pool.query('UPDATE services SET active=0 WHERE id=?', [id]); return res.json({ ok: true, deactivated: true }); }
  const [r] = await pool.query('DELETE FROM services WHERE id=?', [id]);
  if (!r.affectedRows) throw new HttpError(404, 'Servicio no encontrado');
  res.json({ ok: true, deactivated: false });
}));

router.get('/clients', ah(async (req, res) => res.json(await stats.clientsList(String(req.query.q || '').slice(0, 60)))));
router.delete('/clients/:id', ah(async (req, res) => {
  const id = v.int(req.params.id, 'Id');
  const [r] = await pool.query('DELETE FROM clients WHERE id=?', [id]);
  if (!r.affectedRows) throw new HttpError(404, 'Cliente no encontrado');
  res.json({ ok: true });
}));
router.get('/clients/:id', ah(async (req, res) => {
  const id = v.int(req.params.id, 'Id');
  const [[c]] = await pool.query('SELECT id, name, phone, created_at FROM clients WHERE id=?', [id]);
  if (!c) throw new HttpError(404, 'Cliente no encontrado');
  const [history] = await pool.query('SELECT a.code, a.date, a.time, a.status, a.price, s.name service FROM appointments a JOIN services s ON s.id=a.service_id WHERE a.client_id=? ORDER BY a.date DESC, a.time DESC', [id]);
  res.json({ ...c, history });
}));
module.exports = router;
