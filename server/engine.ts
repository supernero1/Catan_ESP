import { randomUUID } from 'node:crypto';
import { avatarFor, isAvatar } from '../shared/avatars.js';
import { makeBoard, neighbor, shuffle } from '../shared/board.js';
import { Action, BuildKind, Bundle, COLORS, COSTS, DevKind, EMPTY, Game, Player, RESOURCES, Resource, View } from '../shared/types.js';

function need(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
export const total = (b: Partial<Bundle>) => Object.values(b).reduce((a, b) => a + (b || 0), 0);
export const canPay = (b: Bundle, cost: Partial<Bundle>) => RESOURCES.every(r => b[r] >= (cost[r] || 0));
function bundle(value: unknown): Bundle {
  need(value && typeof value === 'object', 'Selecciona los recursos.'); const out = EMPTY();
  for (const r of RESOURCES) { const n = (value as Bundle)[r] ?? 0; need(Number.isInteger(n) && n >= 0 && n <= 95, 'Cantidad de recursos inválida.'); out[r] = n; }
  return out;
}
function resource(value: unknown): Resource { need(RESOURCES.includes(value as Resource), 'Recurso inválido.'); return value as Resource; }
export function log(g: Game, text: string, kind: Game['log'][number]['kind'] = 'info', player?: number) { g.log.push({ id: (g.log.at(-1)?.id ?? 0) + 1, text, kind, player }); g.log = g.log.slice(-100); }
export function createGame(code: string): Game {
  const board = makeBoard();
  return { code, host: 0, board, players: [], status: 'lobby', turn: 0, round: 1, turnSerial: 1, phase: 'settlement', setupIndex: 0, setupVertex: null, dice: null, robber: board.tiles.find(t => t.terrain === 'desert')!.id,
    bank: { wood: 19, brick: 19, wool: 19, grain: 19, ore: 19 }, deck: shuffle<DevKind>([...Array(14).fill('knight'), ...Array(5).fill('point'), 'roads', 'roads', 'plenty', 'plenty', 'monopoly', 'monopoly']),
    longestRoad: null, largestArmy: null, discards: {}, victims: [], returnPhase: 'action', freeRoads: 0, playedDev: false, trade: null, winner: null, log: [], created: Date.now() };
}
export function addPlayer(g: Game, name: string, bot = false, avatar?: unknown): Player {
  need(g.status === 'lobby' && g.players.length < 4, 'Esta sala ya está completa o la partida comenzó.');
  need(String(name).trim().length > 0, 'Escribe el nombre de tu explorador.');
  need(avatar === undefined || isAvatar(avatar), 'Elige uno de los 10 animales disponibles.');
  const p: Player = { id: g.players.length, name: String(name).trim().slice(0, 20), avatar: avatarFor(avatar, g.players.length), color: COLORS[g.players.length], token: randomUUID(), bot, connected: bot, resources: EMPTY(), dev: [], knights: 0 };
  g.players.push(p); log(g, `${p.name} llegó a la isla.`, 'info', p.id); return p;
}
export function legal(g: Game, id: number, kind: BuildKind): number[] {
  const { board: b } = g;
  if (kind === 'settlement') return b.vertices.filter(v => v.owner === null && v.edges.every(e => neighbor(b, b.edges[e], v.id).owner === null) && (g.status === 'setup' || v.edges.some(e => b.edges[e].owner === id))).map(v => v.id);
  if (kind === 'city') return b.vertices.filter(v => v.owner === id && v.level === 1).map(v => v.id);
  return b.edges.filter(e => e.owner === null && (g.status === 'setup' ? (e.a === g.setupVertex || e.b === g.setupVertex) : [e.a, e.b].some(n => {
    const v = b.vertices[n]; return v.owner === id || (v.owner === null && v.edges.some(eid => b.edges[eid].owner === id));
  }))).map(e => e.id);
}
export function roadLength(g: Game, id: number): number {
  const walk = (v: number, used: Set<number>): number => {
    if (used.size && g.board.vertices[v].owner !== null && g.board.vertices[v].owner !== id) return 0;
    let max = 0;
    for (const eid of g.board.vertices[v].edges) { const edge = g.board.edges[eid]; if (edge.owner !== id || used.has(eid)) continue; const next = new Set(used); next.add(eid); max = Math.max(max, 1 + walk(edge.a === v ? edge.b : edge.a, next)); }
    return max;
  };
  return Math.max(0, ...g.board.vertices.filter(v => v.edges.some(e => g.board.edges[e].owner === id)).map(v => walk(v.id, new Set())));
}
function award(g: Game, key: 'longestRoad' | 'largestArmy', values: number[], minimum: number) {
  const max = Math.max(...values); const tied = values.map((v, i) => v === max ? i : -1).filter(i => i !== -1); const old = g[key];
  g[key] = max < minimum ? null : old !== null && tied.includes(old) ? old : tied.length === 1 ? tied[0] : null;
  if (g[key] !== null && g[key] !== old) log(g, `${g.players[g[key]!].name} consigue ${key === 'longestRoad' ? 'la ruta más larga' : 'el mayor ejército'} (+2 puntos).`, 'info', g[key]!);
}
export function points(g: Game, id: number, hidden = false): number { return g.board.vertices.filter(v => v.owner === id).reduce((s, v) => s + v.level, 0) + (g.longestRoad === id ? 2 : 0) + (g.largestArmy === id ? 2 : 0) + (hidden ? g.players[id].dev.filter(c => c.kind === 'point').length : 0); }
function victory(g: Game) {
  award(g, 'longestRoad', g.players.map(p => roadLength(g, p.id)), 5); award(g, 'largestArmy', g.players.map(p => p.knights), 3);
  if (g.status === 'playing' && points(g, g.turn, true) >= 10) { g.status = 'finished'; g.winner = g.turn; g.trade = null; log(g, `¡${g.players[g.turn].name} conquistó la isla con ${points(g, g.turn, true)} puntos!`); }
}
function pay(g: Game, p: Player, cost: Partial<Bundle>) { need(canPay(p.resources, cost), 'No tienes los recursos necesarios.'); for (const r of RESOURCES) { p.resources[r] -= cost[r] || 0; g.bank[r] += cost[r] || 0; } }
function give(g: Game, p: Player, gain: Partial<Bundle>) { need(canPay(g.bank, gain), 'El banco no tiene suficientes recursos.'); for (const r of RESOURCES) { p.resources[r] += gain[r] || 0; g.bank[r] -= gain[r] || 0; } }
export function produce(g: Game, roll: number) {
  for (const r of RESOURCES) {
    const gains = g.players.map(() => 0);
    for (const t of g.board.tiles.filter(t => t.number === roll && t.terrain === r && t.id !== g.robber)) for (const n of t.nodes) { const v = g.board.vertices[n]; if (v.owner !== null) gains[v.owner] += v.level; }
    const demand = gains.reduce((a, b) => a + b, 0);
    // Si el banco no alcanza para varios jugadores, no reparto ese recurso. Si solo cobra uno, recibe lo que quede.
    if (g.bank[r] < demand && gains.filter(n => n > 0).length > 1) continue;
    gains.forEach((amount, i) => { const n = Math.min(amount, g.bank[r]); g.players[i].resources[r] += n; g.bank[r] -= n; });
  }
}
export function tradeRate(g: Game, id: number, r: Resource): number { const ports = g.board.vertices.filter(v => v.owner === id).map(v => v.port); return ports.includes(r) ? 2 : ports.includes('any') ? 3 : 4; }
function steal(g: Game, p: Player, victimId: number) { need(g.victims.includes(victimId), 'Elige un rival junto al ladrón.'); const victim = g.players[victimId]; const bag = RESOURCES.flatMap(r => Array(victim.resources[r]).fill(r) as Resource[]); const r = bag[Math.floor(Math.random() * bag.length)]; if (r) { victim.resources[r]--; p.resources[r]++; } log(g, `${p.name} robó una carta a ${victim.name}.`, 'robber', p.id); g.victims = []; g.phase = g.returnPhase; }
export function startGame(g: Game) { need(g.status === 'lobby' && g.players.length === 4, 'Se necesitan cuatro exploradores. Puedes completar con bots.'); g.status = 'setup'; g.turn = 0; g.phase = 'settlement'; log(g, 'La aventura comienza. Colocación inicial: 1 → 2 → 3 → 4 → 4 → 3 → 2 → 1.'); }

export function applyAction(g: Game, id: number, action: Action): void {
  // Aplico la acción sobre una copia; si falla una validación, la partida queda como estaba.
  const draft = structuredClone(g); act(draft, id, action); Object.assign(g, draft);
}
function act(g: Game, id: number, a: Action) {
  const p = g.players[id]; need(p, 'Jugador desconocido.'); need(g.status !== 'finished', 'La partida ya terminó.');
  if (a.type === 'start') { need(id === g.host, 'Solo el anfitrión puede iniciar.'); startGame(g); return; }
  if (a.type === 'bots') { need(id === g.host && g.status === 'lobby', 'Solo el anfitrión puede completar la sala.'); for (const name of ['Bruno', 'Luna', 'Nico', 'Vera']) { if (g.players.length === 4) break; if (!g.players.some(p => p.name.toLowerCase() === name.toLowerCase())) addPlayer(g, name, true); } return; }
  need(g.status === 'setup' || g.status === 'playing', 'La partida aún no comienza.');
  if (a.type === 'discard') {
    need(g.phase === 'discard' && g.discards[id] > 0, 'No necesitas descartar.'); const b = bundle(a.resources); need(total(b) === g.discards[id], `Debes descartar ${g.discards[id]} cartas.`); pay(g, p, b); delete g.discards[id]; log(g, `${p.name} descartó ${total(b)} cartas.`, 'robber', id); if (!Object.keys(g.discards).length) g.phase = 'robber'; return;
  }
  if (a.type === 'acceptTrade') {
    need(g.phase === 'action' && g.trade && g.trade.from !== id, 'No hay una oferta disponible.'); const offer = g.trade; const owner = g.players[offer.from]; need(canPay(p.resources, offer.want) && canPay(owner.resources, offer.give), 'Ya no hay suficientes recursos para este intercambio.');
    for (const r of RESOURCES) { p.resources[r] += offer.give[r] - offer.want[r]; owner.resources[r] += offer.want[r] - offer.give[r]; }
    log(g, `${owner.name} y ${p.name} intercambiaron recursos.`, 'trade', id); g.trade = null; return;
  }
  need(g.turn === id, 'Es el turno de otro explorador.');
  if (a.type === 'build') {
    const kind = a.kind as BuildKind; need(['road', 'settlement', 'city'].includes(kind), 'Construcción inválida.'); const place = Number(a.id); const setup = g.status === 'setup', free = g.phase === 'freeRoad';
    need(setup ? (g.phase === 'settlement' && kind === 'settlement') || (g.phase === 'setupRoad' && kind === 'road') : g.phase === 'action' || (free && kind === 'road'), 'Ahora no puedes construir eso.');
    need(legal(g, id, kind).includes(place), 'Esta ubicación no es válida.');
    const count = kind === 'road' ? g.board.edges.filter(e => e.owner === id).length : g.board.vertices.filter(v => v.owner === id && v.level === (kind === 'city' ? 2 : 1)).length;
    need(count < (kind === 'road' ? 15 : kind === 'city' ? 4 : 5), 'No te quedan piezas de ese tipo.');
    if (!setup && !free) pay(g, p, COSTS[kind]);
    if (kind === 'road') g.board.edges[place].owner = id; else { g.board.vertices[place].owner = id; g.board.vertices[place].level = kind === 'city' ? 2 : 1; }
    log(g, `${p.name} construyó ${kind === 'road' ? 'un camino' : kind === 'city' ? 'una ciudad' : 'un poblado'}.`, 'build', id);
    if (setup) {
      if (kind === 'settlement') { g.setupVertex = place; g.phase = 'setupRoad'; if (g.setupIndex >= 4) { const gain = EMPTY(); for (const tid of g.board.vertices[place].tiles) { const r = g.board.tiles[tid].terrain; if (r !== 'desert') gain[r]++; } give(g, p, gain); } }
      else { g.setupIndex++; g.setupVertex = null; if (g.setupIndex === 8) { g.status = 'playing'; g.turn = 0; g.phase = 'roll'; log(g, '¡Todos listos! Lanza los dados y escribe tu historia.'); } else { g.turn = [0, 1, 2, 3, 3, 2, 1, 0][g.setupIndex]; g.phase = 'settlement'; } }
    } else if (free) { g.freeRoads--; if (!g.freeRoads || !legal(g, id, 'road').length || g.board.edges.filter(e => e.owner === id).length === 15) { g.freeRoads = 0; g.phase = g.returnPhase; } }
  } else if (a.type === 'roll') {
    need(g.phase === 'roll', 'Ya lanzaste los dados en este turno.'); g.dice = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]; const n = g.dice[0] + g.dice[1]; log(g, `${p.name} lanzó ${g.dice[0]} + ${g.dice[1]} = ${n}.`, 'dice', id);
    if (n === 7) { g.discards = {}; for (const player of g.players) if (total(player.resources) > 7) g.discards[player.id] = Math.floor(total(player.resources) / 2); g.returnPhase = 'action'; g.phase = Object.keys(g.discards).length ? 'discard' : 'robber'; }
    else { produce(g, n); g.phase = 'action'; }
  } else if (a.type === 'robber') {
    const tid = Number(a.id); need(g.phase === 'robber' && Number.isInteger(tid) && g.board.tiles[tid] && tid !== g.robber, 'Mueve el ladrón a otro terreno.'); g.robber = tid;
    g.victims = [...new Set(g.board.tiles[tid].nodes.map(n => g.board.vertices[n].owner).filter((owner): owner is number => owner !== null && owner !== id && total(g.players[owner].resources) > 0))];
    log(g, `${p.name} movió el ladrón.`, 'robber', id); if (g.victims.length === 1) steal(g, p, g.victims[0]); else g.phase = g.victims.length ? 'steal' : g.returnPhase;
  } else if (a.type === 'steal') { need(g.phase === 'steal', 'Ahora no puedes robar.'); steal(g, p, Number(a.id));
  } else if (a.type === 'bank') {
    need(g.phase === 'action', 'Primero lanza los dados y resuelve el turno.'); const from = resource(a.give), to = resource(a.want); need(from !== to, 'Selecciona dos recursos diferentes.'); const cost = { [from]: tradeRate(g, id, from) }; pay(g, p, cost); give(g, p, { [to]: 1 }); log(g, `${p.name} comerció con el banco.`, 'trade', id);
  } else if (a.type === 'trade') {
    need(g.phase === 'action', 'Solo puedes comerciar después de lanzar los dados.'); const give = bundle(a.give), want = bundle(a.want); need(total(give) > 0 && total(want) > 0 && RESOURCES.every(r => !give[r] || !want[r]), 'Ofrece y pide recursos diferentes.'); need(canPay(p.resources, give), 'No tienes los recursos que ofreces.'); g.trade = { id: randomUUID(), from: id, give, want }; log(g, `${p.name} propone un intercambio.`, 'trade', id);
  } else if (a.type === 'cancelTrade') { g.trade = null;
  } else if (a.type === 'buyDev') {
    need(g.phase === 'action' && g.deck.length > 0, 'No puedes comprar una carta ahora.'); pay(g, p, COSTS.development); p.dev.push({ id: randomUUID(), kind: g.deck.pop()!, bought: g.turnSerial }); log(g, `${p.name} compró una carta de desarrollo.`, 'build', id);
  } else if (a.type === 'dev') {
    need(g.phase === 'action' || g.phase === 'roll', 'Resuelve la acción pendiente antes de jugar una carta.'); need(!g.playedDev, 'Solo puedes jugar una carta de desarrollo por turno.'); const index = p.dev.findIndex(c => c.id === a.id); need(index >= 0, 'No tienes esa carta.'); const card = p.dev[index]; need(card.kind !== 'point' && card.bought < g.turnSerial, 'Esta carta aún no se puede jugar.');
    const returnPhase = g.phase;
    if (card.kind === 'knight') { p.knights++; g.returnPhase = returnPhase; g.phase = 'robber'; }
    else if (card.kind === 'roads') { need(legal(g, id, 'road').length > 0 && g.board.edges.filter(e => e.owner === id).length < 15, 'No tienes caminos disponibles.'); g.freeRoads = 2; g.returnPhase = returnPhase; g.phase = 'freeRoad'; }
    else if (card.kind === 'plenty') { const b = bundle(a.resources); need(total(b) === 2, 'Elige dos recursos.'); give(g, p, b); }
    else if (card.kind === 'monopoly') { const r = resource(a.resource); for (const other of g.players) if (other.id !== id) { p.resources[r] += other.resources[r]; other.resources[r] = 0; } }
    p.dev.splice(index, 1); g.playedDev = true; log(g, `${p.name} jugó ${card.kind === 'knight' ? 'un caballero' : card.kind === 'roads' ? 'construcción de caminos' : card.kind === 'plenty' ? 'año de abundancia' : 'monopolio'}.`, 'info', id);
  } else if (a.type === 'end') { need(g.phase === 'action', 'Completa las acciones pendientes antes de terminar.'); g.trade = null; g.turn = (g.turn + 1) % 4; if (g.turn === 0) g.round++; g.turnSerial++; g.phase = 'roll'; g.playedDev = false; g.dice = null; log(g, `Es el turno de ${g.players[g.turn].name}.`, 'info', g.turn);
  } else throw new Error('Acción desconocida.');
  victory(g);
}
export function viewFor(g: Game, id: number): View {
  const p = g.players[id]; const { players: _, deck: __, ...rest } = g;
  return { ...rest, players: g.players.map(p => ({ id: p.id, name: p.name, avatar: avatarFor(p.avatar, p.id), color: p.color, bot: p.bot, connected: p.connected, cards: total(p.resources), development: p.dev.length, knights: p.knights, points: points(g, p.id, g.status === 'finished'), roads: g.board.edges.filter(e => e.owner === p.id).length, settlements: g.board.vertices.filter(v => v.owner === p.id && v.level === 1).length, cities: g.board.vertices.filter(v => v.owner === p.id && v.level === 2).length, roadLength: roadLength(g, p.id) })),
    deckCount: g.deck.length, self: p ? { id, resources: { ...p.resources }, dev: p.dev.map(c => ({ ...c })), points: points(g, id, true), ports: g.board.vertices.filter(v => v.owner === id && v.port).map(v => v.port!) } : null,
    legal: { road: p && g.turn === id ? legal(g, id, 'road') : [], settlement: p && g.turn === id ? legal(g, id, 'settlement') : [], city: p && g.turn === id ? legal(g, id, 'city') : [] } };
}
