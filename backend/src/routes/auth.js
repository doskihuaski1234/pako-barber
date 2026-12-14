const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const auth = require('../middleware/auth');
const { jwtSecret, loginMax } = require('../config/env');
const { ah, HttpError } = require('../utils/errors');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: loginMax, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, message: { error: 'Demasiados intentos fallidos. Espera 15 minutos.' } });
const DUMMY = bcrypt.hashSync('dummy-password', 12); // iguala el tiempo de respuesta si el usuario no existe

router.post('/login', limiter, ah(async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') throw new HttpError(400, 'Usuario y contraseña requeridos');
  const [[a]] = await pool.query('SELECT id, username, password_hash FROM admins WHERE username=?', [username]);
  const ok = await bcrypt.compare(password, a ? a.password_hash : DUMMY);
  if (!a || !ok) throw new HttpError(401, 'Usuario o contraseña incorrectos');
  res.json({ token: jwt.sign({ id: a.id, u: a.username }, jwtSecret, { expiresIn: '12h' }), username: a.username });
}));
router.get('/me', auth, (req, res) => res.json(req.admin));
module.exports = router;
