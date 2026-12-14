// Configuración compartida de las pruebas. Usa una base de datos APARTE (pako_barber_test): se recrea en cada ejecución.
// Credenciales de MySQL para las pruebas: variables E2E_DB_HOST / E2E_DB_USER / E2E_DB_PASS (por defecto root sin contraseña).
const path = require('path');
const fs = require('fs');
const e = process.env;
const serverPublicKeyPath = e.E2E_DB_SERVER_PUBLIC_KEY_PATH || e.DB_SERVER_PUBLIC_KEY_PATH;
const dbPort = Number(e.E2E_DB_PORT || e.DB_PORT || 3306);
module.exports = {
  API_PORT: 4100, WEB_PORT: 4173,
  API: 'http://localhost:4100/api',
  ADMIN: { username: 'testadmin', password: 'TestAdmin2026Pass' },
  root: path.resolve(__dirname, '..'),
  db: {
    host: e.E2E_DB_HOST || e.DB_HOST || '127.0.0.1', port: dbPort,
    user: e.E2E_DB_USER || e.DB_USER || 'root', password: e.E2E_DB_PASS || e.DB_PASS || '', database: 'pako_barber_test',
    ...(serverPublicKeyPath ? { serverPublicKey: fs.readFileSync(path.resolve(__dirname, '../backend', serverPublicKeyPath), 'utf8') } : {}),
  },
  serverEnv() {
    return {
      ...e, PORT: '4100', DB_HOST: this.db.host, DB_PORT: String(this.db.port), DB_USER: this.db.user, DB_PASS: this.db.password, DB_NAME: this.db.database,
      ...(serverPublicKeyPath ? { DB_SERVER_PUBLIC_KEY_PATH: serverPublicKeyPath } : {}),
      JWT_SECRET: 'e2e_secret_para_pruebas_automatizadas_1234567890', CORS_ORIGINS: 'http://localhost:4173',
      ADMIN_USER: this.ADMIN.username, ADMIN_PASS: this.ADMIN.password, LOGIN_MAX_ATTEMPTS: '100', PUBLIC_RATE_LIMIT: '100000',
      CLOSED_WEEKDAYS: '', OPEN_HOUR: '09:00', CLOSE_HOUR: '18:00', SLOT_STEP_MIN: '30', BOOKING_WINDOW_DAYS: '60', BUSINESS_WHATSAPP: '50255550000',
    };
  },
  get ADMIN_() { return this.ADMIN; },
};
