// Aplica database/migrations/*.sql pendientes. Antes de cambiar algo guarda un respaldo del esquema en backend/backups/.
const fs = require('fs'), path = require('path'), mysql = require('mysql2/promise');
const { db, expectedDbDataDir } = require('../src/config/env');
const dir = path.join(__dirname, '../../database/migrations');

(async () => {
  const { database, ...connectionOptions } = db;
  const c = await mysql.createConnection({ ...connectionOptions, multipleStatements: true });
  try {
    const [[server]] = await c.query('SELECT VERSION() version, @@port port, @@datadir datadir');
    if (Number(server.port) !== Number(db.port)) {
      throw new Error(`El servidor respondió en el puerto ${server.port}, pero DB_PORT es ${db.port}.`);
    }
    if (expectedDbDataDir) {
      const actualDir = path.normalize(server.datadir).replace(/[\\/]+$/, '').toLowerCase();
      const expectedDir = path.normalize(expectedDbDataDir).replace(/[\\/]+$/, '').toLowerCase();
      if (actualDir !== expectedDir) throw new Error(`La instancia respondió con datadir ${server.datadir}; se esperaba ${expectedDbDataDir}.`);
    }
    console.log(`Conectado a MySQL ${server.version} en ${server.port}; datos: ${server.datadir}`);
    await c.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await c.query(`USE \`${database}\``);
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    const done = new Set((await c.query('SELECT name FROM schema_migrations'))[0].map((r) => r.name));
    const pending = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().filter((f) => !done.has(f));
    if (!pending.length) {
      console.log('Base de datos al día.');
      return;
    }

    const tables = (await c.query('SHOW TABLES'))[0].map((r) => Object.values(r)[0]);
    if (tables.length > 1) {
      let dump = `-- Respaldo de esquema de ${database} (${new Date().toISOString()})\n\n`;
      for (const t of tables) dump += (await c.query(`SHOW CREATE TABLE \`${t}\``))[0][0]['Create Table'] + ';\n\n';
      fs.mkdirSync(path.join(__dirname, '../backups'), { recursive: true });
      const file = path.join(__dirname, '../backups', `schema-${new Date().toISOString().replace(/[:.]/g, '-')}.sql`);
      fs.writeFileSync(file, dump);
      console.log('Respaldo de esquema:', file, '\n(Para respaldar también los datos usa mysqldump; ver README).');
    }
    for (const f of pending) {
      console.log('Aplicando', f);
      await c.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await c.query('INSERT INTO schema_migrations (name) VALUES (?)', [f]);
    }
    console.log('Migraciones aplicadas.');
  } finally {
    await c.end();
  }
})().catch((e) => { console.error('Error en migración:', e.message); process.exitCode = 1; });
