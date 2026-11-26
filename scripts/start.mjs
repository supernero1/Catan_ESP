import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import http from 'node:http';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const production = existsSync(path.join(root, 'dist-server/index.js')) && existsSync(path.join(root, 'dist/index.html'));
if (!existsSync(path.join(root, production ? 'node_modules/express' : 'node_modules/tsx/dist/cli.mjs'))) {
  console.error('Faltan las dependencias. Abre la carpeta en una terminal y ejecuta: npm install');
  process.exitCode = 1;
} else {
  const port = process.env.PORT || '3000';
  const open = () => { const url = `http://localhost:${port}`; if (process.platform === 'win32') spawn('explorer.exe', [url], { stdio: 'ignore', windowsHide: true }).unref(); else console.log(`Abre ${url} en tu navegador.`); };
  const isRunning = () => new Promise(resolve => { const request = http.get(`http://localhost:${port}/api/health`, res => { let body = ''; res.on('data', c => body += c); res.on('end', () => { try { resolve(JSON.parse(body).ok === true); } catch { resolve(false); } }); }); request.on('error', () => resolve(false)); request.setTimeout(1500, () => { request.destroy(); resolve(false); }); });
  if (await isRunning()) { console.log(`Catán ya está abierto en http://localhost:${port}`); open(); }
  else {
    const child = spawn(process.execPath, production ? ['dist-server/index.js'] : ['node_modules/tsx/dist/cli.mjs', 'server/index.ts'], { cwd: root, stdio: 'inherit', env: process.env, windowsHide: true });
    let opened = false;
    const timer = setInterval(async () => { if (!opened && await isRunning()) { opened = true; clearInterval(timer); open(); } }, 600);
    child.on('exit', code => { clearInterval(timer); process.exitCode = code || 0; });
    child.on('error', e => { clearInterval(timer); console.error(e.message); process.exitCode = 1; });
    process.on('SIGINT', () => child.kill()); process.on('SIGTERM', () => child.kill());
  }
}
