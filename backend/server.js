const env = require('./src/config/env');
const pool = require('./src/db/pool');
const app = require('./src/app');
const { ensureAdmin } = require('./src/services/admins');

(async () => {
  try {
    const [[m]] = await pool.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='schema_migrations'");
    if (!m.n) throw new Error('La base de datos no está migrada. Ejecuta: npm run db:migrate');
    await ensureAdmin();
    app.listen(env.port, () => console.log(`API Pako Barber en http://localhost:${env.port}`));
  } catch (e) { console.error('No se pudo iniciar:', e.message); process.exit(1); }
})();
