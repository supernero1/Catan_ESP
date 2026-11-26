import test from 'node:test';
import assert from 'node:assert/strict';
import { addPlayer, applyAction, createGame, legal, points, produce, roadLength, startGame, total, tradeRate, viewFor } from '../server/engine.js';
import { botAction } from '../server/bots.js';
import { makeBoard } from '../shared/board.js';
import { AVATARS, avatarFor } from '../shared/avatars.js';
import { Bundle, EMPTY, Game, RESOURCES } from '../shared/types.js';
const populated = () => { const g = createGame('ABC234'); for (const n of ['A', 'B', 'C', 'D']) addPlayer(g, n, true); return g; };
test('ten named animal avatars are validated, public and independent of private hands', () => {
  assert.equal(AVATARS.length, 10); assert.equal(new Set(AVATARS.map(a => a.id)).size, 10);
  for (const animal of AVATARS) { const g = createGame('ABC234'); const p = addPlayer(g, '  Ana  ', false, animal.id); assert.equal(p.name, 'Ana'); assert.equal(p.avatar, animal.id); assert.equal(viewFor(g, 0).players[0].avatar, animal.id); }
  const g = createGame('ABC234'); assert.throws(() => addPlayer(g, '', false, 'fox'), /nombre/); assert.throws(() => addPlayer(g, 'Ana', false, 'dragon'), /10 animales/); assert.equal(g.players.length, 0);
  assert.equal(avatarFor(undefined), 'fox'); assert.equal(avatarFor('old-avatar', 1), 'cat');
});
test('new rooms get a newly generated map while views within one room share that map', () => {
  const a = populated(), b = populated(); assert.notDeepEqual(a.board.tiles.map(t => [t.terrain, t.number]), b.board.tiles.map(t => [t.terrain, t.number])); assert.deepEqual(viewFor(a, 0).board, viewFor(a, 3).board);
});
test('bots keep the chosen human avatar and avoid duplicate player names', () => {
  for (const name of ['bruno', 'LUNA', 'Nico', 'Vera']) {
    const g = createGame('ABC234'); addPlayer(g, name, false, 'panda'); applyAction(g, 0, { type: 'bots' });
    assert.equal(g.players.length, 4); assert.equal(new Set(g.players.map(p => p.name.toLowerCase())).size, 4); assert.equal(g.players[0].avatar, 'panda'); assert.equal(g.players.filter(p => p.bot).length, 3);
  }
});
function ready() { const g = populated(); startGame(g); while (g.status === 'setup') applyAction(g, g.turn, botAction(g, g.turn)!); return g; }
function fund(g: Game, id: number, b: Partial<Bundle>) { for (const r of RESOURCES) { const n = b[r] || 0; g.players[id].resources[r] += n; g.bank[r] -= n; } }
function conservation(g: Game) { for (const r of RESOURCES) { assert.equal(g.bank[r] + g.players.reduce((s, p) => s + p.resources[r], 0), 19, `Conservation of ${r}`); assert.ok(g.bank[r] >= 0); for (const p of g.players) assert.ok(Number.isInteger(p.resources[r]) && p.resources[r] >= 0); } }

test('variable board has 19 hexes, 54 intersections, 72 roads and 9 disjoint ports', () => {
  for (let attempt = 0; attempt < 40; attempt++) { const b = makeBoard(); assert.equal(b.tiles.length, 19); assert.equal(b.vertices.length, 54); assert.equal(b.edges.length, 72); assert.equal(b.edges.filter(e => e.port).length, 9); assert.equal(b.vertices.filter(v => v.port).length, 18); assert.equal(b.tiles.filter(t => t.terrain === 'desert').length, 1); assert.equal(b.tiles.filter(t => [6, 8].includes(t.number)).length, 4); assert.ok(!b.edges.some(e => e.tiles.length === 2 && e.tiles.every(t => [6, 8].includes(b.tiles[t].number)))); }
});
test('snake setup order, distance rule, two starting pieces and second-settlement resources', () => {
  const g = populated(); startGame(g); const order: number[] = []; const second = new Map<number, number[]>();
  while (g.status === 'setup') { const id = g.turn; const a = botAction(g, id)!; if (g.phase === 'settlement') { order.push(id); if (g.setupIndex >= 4) second.set(id, [...g.board.vertices[a.id as number].tiles]); } applyAction(g, id, a); conservation(g); }
  assert.deepEqual(order, [0, 1, 2, 3, 3, 2, 1, 0]); assert.equal(g.turn, 0); assert.equal(g.phase, 'roll');
  for (const p of g.players) { assert.equal(points(g, p.id), 2); assert.equal(g.board.edges.filter(e => e.owner === p.id).length, 2); const expected = EMPTY(); for (const t of second.get(p.id)!) { const r = g.board.tiles[t].terrain; if (r !== 'desert') expected[r]++; } assert.deepEqual(p.resources, expected); }
  for (const e of g.board.edges) assert.ok(g.board.vertices[e.a].owner === null || g.board.vertices[e.b].owner === null);
});
test('rejected actions are atomic and enforce turn order and phases', () => {
  const g = ready(), before = JSON.stringify(g); assert.throws(() => applyAction(g, 1, { type: 'roll' }), /turno/); assert.equal(JSON.stringify(g), before);
  assert.throws(() => applyAction(g, 0, { type: 'end' }), /pendientes/); assert.throws(() => applyAction(g, 0, { type: 'build', kind: 'road', id: legal(g, 0, 'road')[0] }), /Ahora/); assert.equal(JSON.stringify(g), before);
  g.phase = 'action'; const initial = JSON.stringify(g); assert.throws(() => applyAction(g, 0, { type: 'bank', give: 'wood', want: 'ore' })); assert.equal(JSON.stringify(g), initial);
});
test('production pays one per settlement, two per city, and robber blocks terrain', () => {
  const g = populated(), tile = g.board.tiles.find(t => t.terrain === 'wood')!; const a = g.board.vertices[tile.nodes[0]], b = g.board.vertices[tile.nodes[2]]; a.owner = 0; a.level = 1; b.owner = 1; b.level = 2;
  for (const t of g.board.tiles) if (t.id !== tile.id && t.number === tile.number) t.number = 0;
  produce(g, tile.number); assert.equal(g.players[0].resources.wood, 1); assert.equal(g.players[1].resources.wood, 2); conservation(g);
  g.robber = tile.id; produce(g, tile.number); assert.equal(g.players[0].resources.wood, 1); assert.equal(g.players[1].resources.wood, 2);
});
test('scarce bank resources are not distributed unfairly', () => {
  const g = populated(); for (const t of g.board.tiles) t.number = 0; const tile = g.board.tiles.find(t => t.terrain === 'grain')!; tile.number = 6; const a = g.board.vertices[tile.nodes[0]], b = g.board.vertices[tile.nodes[2]]; a.owner = 0; a.level = 2; b.owner = 1; b.level = 1; fund(g, 2, { grain: 18 });
  produce(g, 6); assert.equal(g.players[0].resources.grain, 0); assert.equal(g.players[1].resources.grain, 0); b.owner = null; b.level = 0; produce(g, 6); assert.equal(g.players[0].resources.grain, 1); conservation(g);
});
test('cities cost 3 ore + 2 grain and return a settlement to the supply', () => {
  const g = ready(); g.phase = 'action'; fund(g, 0, { ore: 3, grain: 2 }); const v = legal(g, 0, 'city')[0]; const before = { ...g.players[0].resources }; applyAction(g, 0, { type: 'build', kind: 'city', id: v }); assert.equal(g.board.vertices[v].level, 2); assert.equal(points(g, 0), 3); assert.equal(g.players[0].resources.ore, before.ore - 3); assert.equal(g.players[0].resources.grain, before.grain - 2); conservation(g);
});
test('bank trades honor specific and generic ports and reject invalid withdrawals atomically', () => {
  const g = populated(); g.status = 'playing'; g.phase = 'action'; const v = g.board.vertices.find(v => v.port === 'wood')!; v.owner = 0; v.level = 1; fund(g, 0, { wood: 8 }); assert.equal(tradeRate(g, 0, 'wood'), 2); assert.equal(tradeRate(g, 0, 'ore'), 4);
  applyAction(g, 0, { type: 'bank', give: 'wood', want: 'grain' }); assert.equal(g.players[0].resources.wood, 6); assert.equal(g.players[0].resources.grain, 1);
  const any = g.board.vertices.find(v => v.port === 'any')!; any.owner = 0; any.level = 1; assert.equal(tradeRate(g, 0, 'ore'), 3); fund(g, 1, { ore: 19 }); const before = JSON.stringify(g); assert.throws(() => applyAction(g, 0, { type: 'bank', give: 'wood', want: 'ore' }), /banco/); assert.equal(JSON.stringify(g), before); conservation(g);
});
test('domestic trades require real resources, only involve the active player and clear once accepted', () => {
  const g = populated(); g.status = 'playing'; g.phase = 'action'; fund(g, 0, { wood: 2 }); fund(g, 1, { grain: 2 });
  assert.throws(() => applyAction(g, 1, { type: 'trade', give: { grain: 1 }, want: { wood: 1 } }), /turno/);
  applyAction(g, 0, { type: 'trade', give: { wood: 2 }, want: { grain: 1 } }); assert.throws(() => applyAction(g, 2, { type: 'acceptTrade' }), /suficientes/); applyAction(g, 1, { type: 'acceptTrade' }); assert.equal(g.players[0].resources.grain, 1); assert.equal(g.players[1].resources.wood, 2); assert.equal(g.trade, null); assert.throws(() => applyAction(g, 1, { type: 'acceptTrade' })); conservation(g);
});
test('discard is enforced for non-active players with no partial state changes', () => {
  const g = populated(); g.status = 'playing'; g.phase = 'discard'; g.discards = { 1: 4, 2: 4 }; fund(g, 1, { wood: 8 }); fund(g, 2, { brick: 9 });
  const before = JSON.stringify(g); assert.throws(() => applyAction(g, 1, { type: 'discard', resources: { wood: 3 } }), /4/); assert.equal(JSON.stringify(g), before);
  applyAction(g, 1, { type: 'discard', resources: { wood: 4 } }); assert.equal(g.phase, 'discard'); applyAction(g, 2, { type: 'discard', resources: { brick: 4 } }); assert.equal(g.phase, 'robber'); conservation(g);
});
test('rolling a seven creates exact discard obligations and a second roll is rejected', t => {
  const g = populated(); g.status = 'playing'; g.phase = 'roll'; fund(g, 0, { wood: 8 }); fund(g, 1, { brick: 9 }); fund(g, 2, { wool: 7 });
  let calls = 0; t.mock.method(Math, 'random', () => calls++ === 0 ? .4 : .51); applyAction(g, 0, { type: 'roll' });
  assert.deepEqual(g.dice, [3, 4]); assert.equal(g.phase, 'discard'); assert.deepEqual(g.discards, { 0: 4, 1: 4 }); assert.throws(() => applyAction(g, 0, { type: 'roll' }), /Ya lanzaste/);
  applyAction(g, 0, { type: 'discard', resources: { wood: 4 } }); applyAction(g, 1, { type: 'discard', resources: { brick: 4 } }); assert.equal(g.phase, 'robber'); conservation(g);
});
test('robber must move and steals exactly one card from eligible opponents', () => {
  const g = populated(); g.status = 'playing'; g.phase = 'robber'; const t = g.board.tiles.find(t => t.id !== g.robber)!; const v = g.board.vertices[t.nodes[0]]; v.owner = 1; v.level = 1; fund(g, 1, { ore: 3 });
  assert.throws(() => applyAction(g, 0, { type: 'robber', id: g.robber })); applyAction(g, 0, { type: 'robber', id: t.id }); assert.equal(g.players[0].resources.ore, 1); assert.equal(g.players[1].resources.ore, 2); assert.equal(g.phase, 'action'); conservation(g);
});
test('multiple robber victims are chosen explicitly and outsiders cannot be robbed', () => {
  const g = populated(); g.status = 'playing'; g.phase = 'robber'; const tile = g.board.tiles.find(t => t.id !== g.robber)!;
  for (const [i, owner] of [[0, 1], [2, 2]]) { const v = g.board.vertices[tile.nodes[i]]; v.owner = owner; v.level = 1; fund(g, owner, { wood: 1 }); }
  applyAction(g, 0, { type: 'robber', id: tile.id }); assert.equal(g.phase, 'steal'); assert.deepEqual(g.victims.sort(), [1, 2]); assert.throws(() => applyAction(g, 0, { type: 'steal', id: 3 })); applyAction(g, 0, { type: 'steal', id: 2 }); assert.equal(g.players[0].resources.wood, 1); assert.equal(g.players[1].resources.wood, 1); assert.equal(g.players[2].resources.wood, 0); conservation(g);
});
test('development deck composition, purchase timing and once-per-turn restriction', () => {
  const g = populated(); assert.equal(g.deck.length, 25); assert.equal(g.deck.filter(c => c === 'knight').length, 14); assert.equal(g.deck.filter(c => c === 'point').length, 5); g.status = 'playing'; g.phase = 'action'; fund(g, 0, { ore: 1, grain: 1, wool: 1 }); g.deck[g.deck.length - 1] = 'knight';
  applyAction(g, 0, { type: 'buyDev' }); const c = g.players[0].dev[0]; assert.throws(() => applyAction(g, 0, { type: 'dev', id: c.id }), /aún/); g.turnSerial++; applyAction(g, 0, { type: 'dev', id: c.id }); assert.equal(g.players[0].knights, 1); assert.equal(g.phase, 'robber'); assert.equal(g.players[0].dev.length, 0); conservation(g);
  g.players[0].dev.push({ id: 'second', kind: 'monopoly', bought: 0 }); g.phase = 'action'; assert.throws(() => applyAction(g, 0, { type: 'dev', id: 'second', resource: 'wood' }), /por turno/);
});
test('knight can be played before rolling and returns to the roll phase', () => {
  const g = ready(); g.players[0].dev.push({ id: 'knight', kind: 'knight', bought: 0 }); applyAction(g, 0, { type: 'dev', id: 'knight' }); const tile = g.board.tiles.find(t => t.id !== g.robber && t.nodes.every(n => g.board.vertices[n].owner === null || g.board.vertices[n].owner === 0))!; applyAction(g, 0, { type: 'robber', id: tile.id }); assert.equal(g.phase, 'roll');
});
test('plenty takes two bank cards and monopoly moves all chosen cards without changing bank', () => {
  const g = populated(); g.status = 'playing'; g.phase = 'action'; g.players[0].dev = [{ id: 'plenty', kind: 'plenty', bought: 0 }]; applyAction(g, 0, { type: 'dev', id: 'plenty', resources: { grain: 2 } }); assert.equal(g.players[0].resources.grain, 2); conservation(g);
  g.playedDev = false; g.players[0].dev.push({ id: 'monopoly', kind: 'monopoly', bought: 0 }); fund(g, 1, { wood: 3 }); fund(g, 2, { wood: 4 }); applyAction(g, 0, { type: 'dev', id: 'monopoly', resource: 'wood' }); assert.equal(g.players[0].resources.wood, 7); assert.equal(g.players[1].resources.wood, 0); conservation(g);
});
test('free roads do not cost resources and restore the original phase', () => {
  const g = ready(); g.phase = 'action'; const before = { ...g.players[0].resources }; g.players[0].dev.push({ id: 'roads', kind: 'roads', bought: 0 }); applyAction(g, 0, { type: 'dev', id: 'roads' }); assert.equal(g.phase, 'freeRoad'); for (let i = 0; i < 2; i++) applyAction(g, 0, { type: 'build', kind: 'road', id: legal(g, 0, 'road')[0] }); assert.equal(g.phase, 'action'); assert.deepEqual(g.players[0].resources, before); conservation(g);
});
test('longest road counts trails, excludes branches and is interrupted by enemy settlements', () => {
  const g = populated(); const vertices = Array.from({ length: 7 }, (_, id) => ({ id, x: 0, z: 0, tiles: [], edges: [] as number[], owner: null as number | null, level: 0 as 0 | 1 | 2 })); const pairs = [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]]; const edges = pairs.map(([a, b], id) => { vertices[a].edges.push(id); vertices[b].edges.push(id); return { id, a, b, tiles: [], owner: 0 }; }); g.board = { tiles: [], vertices, edges }; assert.equal(roadLength(g, 0), 4); vertices[2].owner = 1; vertices[2].level = 1; assert.equal(roadLength(g, 0), 2);
});
test('the road award keeps its owner on a tie and moves only when surpassed', () => {
  const g = populated(); g.status = 'playing'; g.phase = 'action';
  const vertices = Array.from({ length: 15 }, (_, id) => ({ id, x: 0, z: 0, tiles: [], edges: [] as number[], owner: null as number | null, level: 0 as 0 | 1 | 2 }));
  const edges: Game['board']['edges'] = [];
  for (const [start, owner] of [[0, 0], [8, 1]]) for (let i = 0; i < 5; i++) { const id = edges.length, a = start + i, b = a + 1; edges.push({ id, a, b, tiles: [], owner }); vertices[a].edges.push(id); vertices[b].edges.push(id); }
  g.board = { vertices, edges, tiles: [] }; g.longestRoad = 0; applyAction(g, 0, { type: 'cancelTrade' }); assert.equal(g.longestRoad, 0);
  const id = edges.length; edges.push({ id, a: 13, b: 14, tiles: [], owner: 1 }); vertices[13].edges.push(id); vertices[14].edges.push(id); g.board = { vertices, edges, tiles: [] }; applyAction(g, 0, { type: 'cancelTrade' }); assert.equal(g.longestRoad, 1); assert.equal(points(g, 1), 2);
});
test('piece limits forbid a sixteenth road and a sixth settlement even with resources', () => {
  const g = ready(); g.phase = 'action'; fund(g, 0, { wood: 4, brick: 4, wool: 2, grain: 2 });
  for (const e of g.board.edges) if (g.board.edges.filter(e => e.owner === 0).length < 15 && e.owner === null) e.owner = 0;
  assert.throws(() => applyAction(g, 0, { type: 'build', kind: 'road', id: legal(g, 0, 'road')[0] }), /piezas/);
  const h = populated(); h.status = 'playing'; h.phase = 'action'; fund(h, 0, { wood: 1, brick: 1, wool: 1, grain: 1 }); let next = -1;
  for (let i = 0; i < 6; i++) { const v = h.board.vertices.find(v => v.owner === null && v.edges.every(eid => { const e = h.board.edges[eid]; return h.board.vertices[e.a === v.id ? e.b : e.a].owner === null; }))!; h.board.edges[v.edges[0]].owner = 0; if (i < 5) { v.owner = 0; v.level = 1; } else next = v.id; }
  assert.ok(legal(h, 0, 'settlement').includes(next)); assert.throws(() => applyAction(h, 0, { type: 'build', kind: 'settlement', id: next }), /piezas/); conservation(g); conservation(h);
});
test('largest army awards two points at three knights and victory includes hidden points', () => {
  const g = populated(); g.status = 'playing'; g.phase = 'action'; g.players[0].knights = 2; g.players[0].dev.push({ id: 'k', kind: 'knight', bought: 0 }); for (let i = 0; i < 4; i++) { g.board.vertices[i].owner = 0; g.board.vertices[i].level = 2; } applyAction(g, 0, { type: 'dev', id: 'k' }); assert.equal(g.largestArmy, 0); assert.equal(g.status, 'finished'); assert.equal(g.winner, 0);
  const other = populated(); other.status = 'playing'; other.phase = 'action'; for (let i = 0; i < 4; i++) { other.board.vertices[i].owner = 0; other.board.vertices[i].level = 2; } other.players[0].dev = [{ id: 'p1', kind: 'point', bought: 0 }, { id: 'p2', kind: 'point', bought: 0 }]; assert.equal(points(other, 0), 8); assert.equal(points(other, 0, true), 10); applyAction(other, 0, { type: 'cancelTrade' }); assert.equal(other.winner, 0);
});
test('private serialization never sends other resource hands, dev identities, tokens or deck order', () => {
  const g = ready(); g.players[1].dev.push({ id: 'secret-card', kind: 'monopoly', bought: 0 }); const view = viewFor(g, 0), serialized = JSON.stringify(view);
  for (const p of g.players) assert.ok(!serialized.includes(p.token)); assert.ok(!serialized.includes('secret-card')); assert.ok(!('resources' in view.players[1])); assert.ok(!('dev' in view.players[1])); assert.ok(!('deck' in view)); assert.deepEqual(view.self!.resources, g.players[0].resources); assert.equal(view.players[1].development, 1); assert.equal(viewFor(g, -1).self, null);
});
test('four bots complete full legal games while conserving all 95 resource cards', { timeout: 90000 }, () => {
  for (let match = 0; match < 6; match++) {
    const g = populated(); startGame(g); let actions = 0;
    while (g.status !== 'finished' && actions < 10000) { const id = g.phase === 'discard' ? Number(Object.keys(g.discards)[0]) : g.turn; const a = botAction(g, id); assert.ok(a, `Bot stuck in ${g.phase}`); try { applyAction(g, id, a); } catch (e) { throw new Error(`Bot action ${JSON.stringify(a)} in ${g.phase}: ${String(e)}`); } conservation(g); actions++; }
    assert.equal(g.status, 'finished', `Bots failed to finish: ${g.players.map(p => points(g, p.id, true)).join(',')} at round ${g.round}`); assert.ok(points(g, g.winner!, true) >= 10);
  }
});
