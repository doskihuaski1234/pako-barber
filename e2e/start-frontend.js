// Compila el frontend apuntando a la API de pruebas y lo sirve con vite preview.
const { spawn, spawnSync } = require('child_process');
const path = require('path');
const cfg = require('./env');
const cwd = path.join(cfg.root, 'frontend');
const viteBin = path.join(cwd, 'node_modules/vite/bin/vite.js');
const env = { ...process.env, VITE_API: cfg.API };
const build = spawnSync(process.execPath, [viteBin, 'build'], { cwd, env, stdio: 'inherit' });
if (build.status) process.exit(build.status);
const child = spawn(process.execPath, [viteBin, 'preview', '--port', String(cfg.WEB_PORT), '--strictPort'], { cwd, env, stdio: 'inherit' });
const stop = () => child.kill();
process.on('SIGTERM', stop); process.on('SIGINT', stop); process.on('exit', stop);
child.on('exit', (code) => process.exit(code ?? 0));
