import { Action, BuildKind, COSTS, EMPTY, Game, RESOURCES, Resource } from '../shared/types.js';
import { canPay, legal, total, tradeRate } from './engine.js';
function siteValue(g: Game, vertex: number, id: number) {
  const owned = new Set(g.board.vertices.filter(v => v.owner === id).flatMap(v => v.tiles.map(t => g.board.tiles[t].terrain)));
  return g.board.vertices[vertex].tiles.reduce((s, t) => { const tile = g.board.tiles[t]; return s + (tile.terrain === 'desert' ? 0 : (6 - Math.abs(7 - tile.number)) * (owned.has(tile.terrain) ? 1 : 1.65)); }, 0) + (g.board.vertices[vertex].port ? 1 : 0);
}
const bestSite = (g: Game, id: number, options: number[]) => [...options].sort((a, b) => siteValue(g, b, id) - siteValue(g, a, id))[0];
const poorest = (g: Game, id: number): Resource => [...RESOURCES].sort((a, b) => g.players[id].resources[a] - g.players[id].resources[b])[0];
export function botAction(g: Game, id: number, actions = 0): Action | null {
  if (g.status === 'lobby' || g.status === 'finished') return null;
  const p = g.players[id];
  if (g.phase === 'discard' && g.discards[id]) {
    const b = EMPTY(), remaining = { ...p.resources }; for (let i = 0; i < g.discards[id]; i++) { const r = [...RESOURCES].sort((a, b) => remaining[b] - remaining[a])[0]; b[r]++; remaining[r]--; } return { type: 'discard', resources: b };
  }
  if (id !== g.turn) return null;
  if (g.status === 'setup') { const kind = g.phase === 'settlement' ? 'settlement' : 'road'; const options = legal(g, id, kind); return { type: 'build', kind, id: kind === 'settlement' ? bestSite(g, id, options) : options[0] }; }
  if (g.phase === 'robber') {
    const options = g.board.tiles.filter(t => t.id !== g.robber).map(t => ({ id: t.id, value: t.nodes.reduce((s, n) => { const v = g.board.vertices[n]; return s + (v.owner === null ? 0 : v.owner === id ? -10 * v.level : v.level * (6 - Math.abs(7 - t.number))); }, 0) }));
    return { type: 'robber', id: options.sort((a, b) => b.value - a.value)[0].id };
  }
  if (g.phase === 'steal') return { type: 'steal', id: [...g.victims].sort((a, b) => total(g.players[b].resources) - total(g.players[a].resources))[0] };
  if (g.phase === 'freeRoad') return { type: 'build', kind: 'road', id: chooseRoad(g, id) };
  if (g.phase === 'roll') return { type: 'roll' };
  if (g.phase !== 'action') return null;
  if (actions > 28) return { type: 'end' };
  if (!g.playedDev) {
    const card = p.dev.find(c => c.kind !== 'point' && c.bought < g.turnSerial);
    if (card) { if (card.kind === 'roads' && (!legal(g, id, 'road').length || g.board.edges.filter(e => e.owner === id).length >= 15)) { /* Guardo la carta hasta que pueda construir caminos. */ }
      else { const b = EMPTY(); b[poorest(g, id)] = 2; return { type: 'dev', id: card.id, resources: b, resource: RESOURCES.reduce((a, b) => g.players.filter(o => o.id !== id).reduce((s, o) => s + o.resources[b] - o.resources[a], 0) > 0 ? b : a) }; }
    }
  }
  for (const kind of ['city', 'settlement', 'road'] as BuildKind[]) {
    const options = legal(g, id, kind); const count = kind === 'road' ? g.board.edges.filter(e => e.owner === id).length : g.board.vertices.filter(v => v.owner === id && v.level === (kind === 'city' ? 2 : 1)).length;
    if (options.length && count < (kind === 'road' ? 15 : kind === 'city' ? 4 : 5) && canPay(p.resources, COSTS[kind])) return { type: 'build', kind, id: kind === 'road' ? chooseRoad(g, id) : bestSite(g, id, options) };
  }
  const target = legal(g, id, 'city').length ? COSTS.city : legal(g, id, 'settlement').length ? COSTS.settlement : COSTS.road;
  for (const want of RESOURCES) {
    if (p.resources[want] >= (target[want] || 0) || !g.bank[want]) continue;
    const from = RESOURCES.find(r => r !== want && p.resources[r] - (target[r] || 0) >= tradeRate(g, id, r));
    if (from) return { type: 'bank', give: from, want };
  }
  if (g.deck.length && canPay(p.resources, COSTS.development)) return { type: 'buyDev' };
  return { type: 'end' };
}
function chooseRoad(g: Game, id: number): number {
  const options = legal(g, id, 'road');
  return [...options].sort((a, b) => value(b) - value(a))[0];
  function value(eid: number) { const e = g.board.edges[eid]; return Math.max(...[e.a, e.b].map(n => { const v = g.board.vertices[n]; const existing = v.edges.some(i => g.board.edges[i].owner === id); const open = v.owner === null && v.edges.every(i => { const edge = g.board.edges[i]; return g.board.vertices[edge.a === n ? edge.b : edge.a].owner === null; }); return siteValue(g, n, id) + (open ? 15 : 0) + (!existing ? 8 : 0); })); }
}
