import express from 'express';
import { createServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { avatarFor } from '../shared/avatars.js';
import { addPlayer, applyAction, createGame, log, startGame, viewFor } from './engine.js';
import { botAction } from './bots.js';
import { Action, Game } from '../shared/types.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = process.env.CATAN_DATA_DIR || path.join(root, 'data'); mkdirSync(data, { recursive: true });
const app = express(), http = createServer(app), io = new Server(http, { maxHttpBufferSize: 16384 });
const games = new Map<string, Game>(); const timers = new Map<string, ReturnType<typeof setTimeout>>(); const seats = new Map<string, string>();
for (const name of readdirSync(data).filter(n => /^[A-Z2-9]{6}\.json$/.test(n))) {
  try { const g = JSON.parse(readFileSync(path.join(data, name), 'utf8')) as Game; for (const p of g.players) { p.connected = p.bot; p.avatar = avatarFor(p.avatar, p.id); } games.set(g.code, g); } catch (e) { console.error(`No se pudo recuperar ${name}:`, e); }
}
function save(g: Game) { const dest = path.join(data, `${g.code}.json`); writeFileSync(`${dest}.tmp`, JSON.stringify(g), { mode: 0o600 }); renameSync(`${dest}.tmp`, dest); }
function broadcast(g: Game) { for (const socket of io.sockets.sockets.values()) if (socket.data.code === g.code) socket.emit('state', viewFor(g, socket.data.player)); }
function changed(g: Game) { save(g); broadcast(g); schedule(g); }
function schedule(g: Game) {
  if (timers.has(g.code) || g.status === 'lobby' || g.status === 'finished') return;
  const bot = g.phase === 'discard' ? g.players.find(p => p.bot && g.discards[p.id]) : g.players[g.turn]?.bot ? g.players[g.turn] : undefined;
  if (!bot) return;
  timers.set(g.code, setTimeout(() => {
    timers.delete(g.code);
    try { const a = botAction(g, bot.id); if (a) { applyAction(g, bot.id, a); changed(g); } } catch (e) { console.error('Bot:', g.code, e); }
  }, g.status === 'setup' ? 650 : 950));
}
function seat(socket: Socket, g: Game, id: number) {
  const key = `${g.code}:${id}`, previous = seats.get(key);
  if (previous && previous !== socket.id) { const old = io.sockets.sockets.get(previous); old?.emit('replaced'); old?.disconnect(true); }
  if (socket.data.code) { const oldGame = games.get(socket.data.code); const oldKey = `${socket.data.code}:${socket.data.player}`; if (seats.get(oldKey) === socket.id) { seats.delete(oldKey); if (oldGame?.players[socket.data.player]) { oldGame.players[socket.data.player].connected = false; broadcast(oldGame); } } }
  socket.data.code = g.code; socket.data.player = id; seats.set(key, socket.id); g.players[id].connected = true;
}
type Ack = (result: { ok: boolean; error?: string; token?: string; code?: string; id?: number }) => void;
io.on('connection', socket => {
  let requests = 0, window = Date.now();
  socket.use((_, next) => { if (Date.now() - window > 1000) { requests = 0; window = Date.now(); } if (++requests > 40) return next(new Error('Demasiadas solicitudes.')); next(); });
  const handle = (fn: (payload: any) => Record<string, unknown>) => (payload: any, ack: Ack = () => {}) => { try { const out = fn(payload || {}); ack({ ok: true, ...out }); } catch (e) { ack({ ok: false, error: e instanceof Error ? e.message : 'No se pudo completar la acción.' }); } };
  socket.on('create', handle(({ name, avatar, solo }) => {
    if (games.size >= 1000) throw new Error('El servidor está lleno.');
    let code = ''; const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; do { code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(''); } while (games.has(code));
    const g = createGame(code), p = addPlayer(g, String(name ?? ''), false, avatar); if (solo) { for (const n of ['Bruno', 'Luna', 'Nico', 'Vera']) { if (g.players.length === 4) break; if (!g.players.some(p => p.name.toLowerCase() === n.toLowerCase())) addPlayer(g, n, true); } startGame(g); }
    games.set(code, g); seat(socket, g, p.id); changed(g); return { token: p.token, code, id: p.id };
  }));
  socket.on('join', handle(({ code, name, avatar }) => { const g = games.get(String(code).toUpperCase()); if (!g) throw new Error('No encontramos esa sala. Revisa el código.'); const p = addPlayer(g, String(name ?? ''), false, avatar); seat(socket, g, p.id); changed(g); return { token: p.token, code: g.code, id: p.id }; }));
  socket.on('resume', handle(({ code, token }) => { const g = games.get(String(code)); const p = g?.players.find(p => !p.bot && p.token === token); if (!g || !p) throw new Error('No pudimos recuperar esa sesión. Crea una nueva sala.'); seat(socket, g, p.id); changed(g); return { code: g.code, id: p.id }; }));
  socket.on('action', handle((action: Action) => { const g = games.get(socket.data.code); if (!g) throw new Error('Primero entra a una sala.'); applyAction(g, socket.data.player, action); changed(g); return {}; }));
  socket.on('chat', handle(({ text }) => { const g = games.get(socket.data.code); if (!g) throw new Error('Primero entra a una sala.'); const message = String(text || '').trim().slice(0, 180); if (message) { log(g, `${g.players[socket.data.player].name}: ${message}`, 'info', socket.data.player); changed(g); } return {}; }));
  socket.on('leave', handle(() => { const g = games.get(socket.data.code); if (g) { g.players[socket.data.player].connected = false; seats.delete(`${g.code}:${socket.data.player}`); delete socket.data.code; delete socket.data.player; changed(g); } return {}; }));
  socket.on('disconnect', () => { const g = games.get(socket.data.code); const key = `${socket.data.code}:${socket.data.player}`; if (g && seats.get(key) === socket.id) { seats.delete(key); g.players[socket.data.player].connected = false; save(g); broadcast(g); } });
});
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/network', (_req, res) => { const addresses = Object.values(os.networkInterfaces()).flat().filter(a => a?.family === 'IPv4' && !a.internal).map(a => `http://${a!.address}:${process.env.PORT || 3000}`); res.json({ addresses }); });
if (process.env.NODE_ENV === 'production' || process.argv[1].includes('dist-server')) {
  app.use(express.static(path.join(root, 'dist'))); app.get('/{*path}', (_req, res) => res.sendFile(path.join(root, 'dist/index.html')));
} else {
  const { createServer: createViteServer } = await import('vite'); const vite = await createViteServer({ root, server: { middlewareMode: true, hmr: { server: http } }, appType: 'spa' }); app.use(vite.middlewares);
}
const port = Number(process.env.PORT) || 3000;
http.listen(port, '0.0.0.0', () => { console.log(`\n  CATAN · La isla nos espera\n  Local: http://localhost:${port}\n`); for (const iface of Object.values(os.networkInterfaces()).flat()) if (iface?.family === 'IPv4' && !iface.internal) console.log(`  Red:   http://${iface.address}:${port}`); for (const g of games.values()) schedule(g); });
