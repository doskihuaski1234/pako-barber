const path = require('path');
const cfg = require('./env');
const mysql = require(path.join(cfg.root, 'backend/node_modules/mysql2/promise'));

const ymd = (d) => d.toISOString().slice(0, 10);
/** Fecha YYYY-MM-DD de hoy + n días (n >= 1 para reservar). */
const dayPlus = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const phone = () => '5' + String(Math.floor(1e7 + Math.random() * 9e7)); // 8 dígitos únicos
let seq = 0; const uniq = () => `${Date.now().toString(36)}${seq++}`;

async function sql(query, params = []) {
  const c = await mysql.createConnection({ ...cfg.db, dateStrings: true });
  try { return (await c.query(query, params))[0]; } finally { await c.end(); }
}
async function adminToken(request) {
  const r = await request.post(`${cfg.API}/auth/login`, { data: cfg.ADMIN });
  return (await r.json()).token;
}
const auth = (token) => ({ Authorization: `Bearer ${token}` });
module.exports = { dayPlus, phone, uniq, sql, adminToken, auth, API: cfg.API, ADMIN: cfg.ADMIN };
