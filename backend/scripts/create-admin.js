// Uso (PowerShell):  npm run admin:create -- usuario "ContraseñaSegura123"
require('../src/config/env');
const { createAdmin } = require('../src/services/admins');
const pool = require('../src/db/pool');
const [u, p] = process.argv.slice(2);
createAdmin(u, p).then(() => console.log('Administrador creado:', u)).catch((e) => { console.error(e.code === 'ER_DUP_ENTRY' ? 'Ese usuario ya existe' : e.message); process.exitCode = 1; }).finally(() => pool.end());
