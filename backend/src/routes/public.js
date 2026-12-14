const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const pool = require('../db/pool');
const bookings = require('../services/bookings');
const { business, open, close, closedWeekdays, publicLimit } = require('../config/env');
const { ah, HttpError } = require('../utils/errors');
const v = require('../utils/validate');

const strict = rateLimit({ windowMs: 15 * 60 * 1000, limit: publicLimit, standardHeaders: true, legacyHeaders: false, message: { error: 'Demasiadas solicitudes, intenta más tarde' } });

router.get('/config', (req, res) => res.json({ ...business, open, close, closedWeekdays }));
router.get('/services', ah(async (req, res) =>
  res.json((await pool.query('SELECT id, name, description, price, duration FROM services WHERE active=1 ORDER BY price, id'))[0])));
router.get('/slots', ah(async (req, res) =>
  res.json(await bookings.availableSlots(v.date(req.query.date), v.int(req.query.serviceId, 'Servicio')))));

router.post('/appointments', strict, ah(async (req, res) => {
  const b = req.body || {};
  const data = { serviceId: v.int(b.serviceId, 'Servicio'), date: v.date(b.date), time: v.time(b.time) };
  if (b.personalCode) {
    data.personalCode = v.str(b.personalCode, 'Código personal', { min: 23, max: 23 }).toUpperCase();
    if (!/^PC-[A-F0-9]{20}$/.test(data.personalCode)) throw new HttpError(400, 'Código personal inválido');
  } else {
    data.name = v.str(b.name, 'Nombre', { min: 2, max: 100 });
    data.phone = v.phone(b.phone);
  }
  res.status(201).json(await bookings.create(data));
}));
router.post('/appointments/lookup', strict, ah(async (req, res) => {
  res.json(await bookings.find(v.str(req.body?.code, 'Código', { max: 12 }), v.phone(req.body?.phone)));
}));
router.post('/appointments/cancel', strict, ah(async (req, res) => {
  res.json(await bookings.cancel(v.str(req.body?.code, 'Código', { max: 12 }), v.phone(req.body?.phone)));
}));
module.exports = router;
