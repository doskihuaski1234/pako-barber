const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const { admin } = require('../config/env');
const COMMON = ['cambiar123', 'cambia_esta_clave', 'password123', 'admin123'];

function passwordProblem(p) {
  if (!p || p.length < 12) return 'La contraseña debe tener al menos 12 caracteres';
  if (!/[a-zA-Z]/.test(p) || !/\d/.test(p)) return 'La contraseña debe incluir letras y números';
  if (COMMON.includes(p.toLowerCase())) return 'Contraseña demasiado común';
  return null;
}
async function createAdmin(username, password) {
  if (!/^[a-zA-Z0-9_.-]{3,50}$/.test(username || '')) throw new Error('Usuario inválido (3-50 caracteres: letras, números, . _ -)');
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  await pool.query('INSERT INTO admins (username, password_hash) VALUES (?,?)', [username, await bcrypt.hash(password, 12)]);
}
async function ensureAdmin() {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM admins');
  if (n) return;
  if (!admin.user || !admin.pass) return console.warn('⚠ No hay administrador. Define ADMIN_USER y ADMIN_PASS en .env o ejecuta: npm run admin:create');
  try { await createAdmin(admin.user, admin.pass); console.log('Administrador creado:', admin.user); }
  catch (e) { console.error('No se creó el administrador:', e.message); process.exit(1); }
}
module.exports = { createAdmin, ensureAdmin };
