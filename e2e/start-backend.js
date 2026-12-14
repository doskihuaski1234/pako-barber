// Recrea la base de datos de pruebas, aplica las migraciones y arranca la API (multiplataforma, funciona en PowerShell).
const { spawn, execFileSync } = require('child_process');
const path = require('path');
const cfg = require('./env');
const env = cfg.serverEnv();
const backend = path.join(cfg.root, 'backend');

(async () => {
  const mysql = require(path.join(backend, 'node_modules/mysql2/promise'));
  if (!cfg.db.database.endsWith('_test')) throw new Error('Protección: solo se puede borrar una base *_test');
  const { database, ...connectionOptions } = cfg.db;
  const c = await mysql.createConnection(connectionOptions);
  await c.query(`DROP DATABASE IF EXISTS \`${cfg.db.database}\``);
  await c.end();
  execFileSync(process.execPath, ['scripts/migrate.js'], { cwd: backend, env, stdio: 'inherit' });
  const child = spawn(process.execPath, ['server.js'], { cwd: backend, env, stdio: 'inherit' });
  const stop = () => child.kill();
  process.on('SIGTERM', stop); process.on('SIGINT', stop); process.on('exit', stop);
  child.on('exit', (code) => process.exit(code ?? 0));
})().catch((e) => { console.error(e.message); process.exit(1); });
