import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { io, Socket } from 'socket.io-client';
import { View } from '../shared/types.js';

test('four real socket clients share a room, protect hands, reject a fifth and recover after restart', { timeout: 60000 }, async () => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'catan-test-')); const sockets: Socket[] = []; let child: ReturnType<typeof spawn> | undefined;
  const boot = async () => { child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { cwd: process.cwd(), env: { ...process.env, PORT: '3107', CATAN_DATA_DIR: dataDir }, stdio: ['ignore', 'pipe', 'pipe'] }); let output = ''; child.stdout!.on('data', c => { output += c; }); child.stderr!.on('data', c => { output += c; }); for (let i = 0; i < 100; i++) { if (child.exitCode !== null) throw new Error(output); try { const res = await fetch('http://localhost:3107/api/health'); if (res.ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error(`Server never started: ${output}`); };
  const stop = () => new Promise<void>(resolve => { if (!child || child.exitCode !== null) { resolve(); return; } child.once('exit', () => resolve()); child.kill(); });
  const connect = () => new Promise<Socket>((resolve, reject) => { const socket = io('http://localhost:3107', { transports: ['websocket'], reconnection: false, timeout: 5000 }); sockets.push(socket); socket.on('connect', () => resolve(socket)); socket.on('connect_error', reject); });
  const send = (s: Socket, event: string, payload: object) => new Promise<any>((resolve, reject) => s.timeout(5000).emit(event, payload, (err: Error, result: unknown) => err ? reject(err) : resolve(result)));
  const until = async (condition: () => boolean) => { for (let i = 0; i < 100; i++) { if (condition()) return; await new Promise(r => setTimeout(r, 10)); } assert.fail('The clients did not synchronize.'); };
  try {
    await boot(); const clients = await Promise.all(Array.from({ length: 4 }, connect)); const states: (View | undefined)[] = []; const avatars = ['fox', 'owl', 'cat', 'panda']; clients.forEach((s, i) => s.on('state', v => states[i] = v));
    assert.equal((await send(clients[0], 'create', { name: '', avatar: 'fox' })).ok, false);
    assert.equal((await send(clients[0], 'create', { name: 'Ana', avatar: 'invalid' })).ok, false);
    const created = await send(clients[0], 'create', { name: 'Ana', avatar: avatars[0] }); assert.equal(created.ok, true); const credentials = [created];
    for (let i = 1; i < 4; i++) { const joined = await send(clients[i], 'join', { code: created.code, name: `Player ${i}`, avatar: avatars[i] }); assert.equal(joined.ok, true); credentials.push(joined); }
    const extra = await connect(); const denied = await send(extra, 'join', { code: created.code, name: 'Fifth' }); assert.equal(denied.ok, false);
    const nonHost = await send(clients[2], 'action', { type: 'start' }); assert.equal(nonHost.ok, false); assert.equal((await send(clients[0], 'action', { type: 'start' })).ok, true);
    const order = [0, 1, 2, 3, 3, 2, 1, 0];
    for (const [step, id] of order.entries()) {
      await until(() => states[id]?.turn === id && states[id]?.phase === 'settlement' && states[id]?.setupIndex === step);
      const g = states[id]!; assert.equal(g.turn, id); assert.equal((await send(clients[id], 'action', { type: 'build', kind: 'settlement', id: g.legal.settlement[0] })).ok, true);
      assert.equal((await send(clients[id], 'action', { type: 'build', kind: 'road', id: states[id]!.legal.road[0] })).ok, true);
    }
    await new Promise(r => setTimeout(r, 50));
    for (let i = 0; i < 4; i++) { const view = states[i]!; assert.equal(view.status, 'playing'); assert.equal(view.self!.id, i); assert.equal(view.players.length, 4); assert.deepEqual(view.players.map(p => p.avatar), avatars); const json = JSON.stringify(view); for (const credential of credentials) assert.ok(!json.includes(credential.token)); for (const player of view.players) { assert.ok(!('resources' in player)); assert.ok(!('dev' in player)); } }
    assert.equal((await send(clients[1], 'action', { type: 'roll' })).ok, false); assert.equal((await send(clients[0], 'action', { type: 'roll' })).ok, true);
    const snapshot = states[0]!; const old = clients[0]; old.disconnect(); const resumed = await connect(); let recovered: View | undefined; resumed.on('state', g => recovered = g); assert.equal((await send(resumed, 'resume', credentials[0])).ok, true); assert.equal(recovered!.self!.id, 0); assert.deepEqual(recovered!.self!.resources, snapshot.self!.resources);
    const unauthorized = await connect(); assert.equal((await send(unauthorized, 'resume', { code: created.code, token: 'wrong-token' })).ok, false);
    for (const s of sockets) s.disconnect(); await stop(); await boot(); const restartClient = await connect(); let restartState: View | undefined; restartClient.on('state', g => restartState = g); assert.equal((await send(restartClient, 'resume', credentials[0])).ok, true); assert.equal(restartState!.code, created.code); assert.equal(restartState!.phase, snapshot.phase); assert.deepEqual(restartState!.players.map(p => p.avatar), avatars); assert.deepEqual(restartState!.self!.resources, snapshot.self!.resources); assert.deepEqual(restartState!.board, snapshot.board);
  } finally { for (const s of sockets) s.disconnect(); await stop(); const safeDir = path.resolve(dataDir); assert.equal(path.dirname(safeDir), path.resolve(os.tmpdir())); assert.ok(path.basename(safeDir).startsWith('catan-test-')); await rm(safeDir, { recursive: true, force: true }); }
});
