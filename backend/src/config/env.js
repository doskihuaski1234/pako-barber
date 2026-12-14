const fs = require('fs');
require('dotenv').config();
const e = process.env;
const WEAK = ['cambia_esto', 'cambiar', 'secret', 'changeme', 'password'];
if (!e.JWT_SECRET || e.JWT_SECRET.length < 32 || WEAK.includes(e.JWT_SECRET.toLowerCase())) {
  console.error('JWT_SECRET es obligatorio (mínimo 32 caracteres). Genera uno con:\n  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
  process.exit(1);
}
const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);
const serverPublicKeyPath = e.DB_SERVER_PUBLIC_KEY_PATH?.trim();
const serverPublicKey = serverPublicKeyPath ? fs.readFileSync(serverPublicKeyPath, 'utf8') : undefined;
const database = e.DB_NAME || 'pako_barber';
if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('DB_NAME solo puede contener letras, números y guiones bajos.');
module.exports = {
  port: +e.PORT || 4000,
  jwtSecret: e.JWT_SECRET,
  db: {
    host: e.DB_HOST || 'localhost',
    port: +e.DB_PORT || 3306,
    user: e.DB_USER || 'root',
    password: e.DB_PASS || '',
    database,
    allowPublicKeyRetrieval: false,
    ...(serverPublicKey ? { serverPublicKey } : {}),
  },
  expectedDbDataDir: e.DB_EXPECTED_DATADIR?.trim(),
  corsOrigins: list(e.CORS_ORIGINS || 'http://localhost:5173'),
  loginMax: +e.LOGIN_MAX_ATTEMPTS || 10,
  publicLimit: +e.PUBLIC_RATE_LIMIT || 60, // reservas/consultas/cancelaciones por IP cada 15 min
  tz: e.BUSINESS_TZ || 'America/Guatemala',
  open: e.OPEN_HOUR || '09:00',
  close: e.CLOSE_HOUR || '18:00',
  step: +e.SLOT_STEP_MIN || 30,
  closedWeekdays: list(e.CLOSED_WEEKDAYS).map(Number),
  windowDays: +e.BOOKING_WINDOW_DAYS || 60,
  admin: { user: e.ADMIN_USER, pass: e.ADMIN_PASS },
  business: {
    name: e.BUSINESS_NAME || 'Pako Barber', whatsapp: (e.BUSINESS_WHATSAPP || '').replace(/\D/g, ''),
    phone: e.BUSINESS_PHONE || '', address: e.BUSINESS_ADDRESS || '', mapsUrl: e.BUSINESS_MAPS_URL || '',
  },
};
