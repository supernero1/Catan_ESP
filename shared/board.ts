import { Board, Edge, Port, Terrain, Vertex } from './types.js';
export function shuffle<T>(items: T[]): T[] { const a = [...items]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function makeBoard(): Board {
  const terrains = shuffle<Terrain>(['wood', 'wood', 'wood', 'wood', 'wool', 'wool', 'wool', 'wool', 'grain', 'grain', 'grain', 'grain', 'brick', 'brick', 'brick', 'ore', 'ore', 'ore', 'desert']);
  const board: Board = { tiles: [], vertices: [], edges: [] }; const nodeMap = new Map<string, number>(); const edgeMap = new Map<string, number>();
  for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) {
    if (Math.abs(q + r) > 2) continue;
    const id = board.tiles.length, x = Math.sqrt(3) * (q + r / 2), z = 1.5 * r;
    const tile = { id, q, r, x, z, terrain: terrains[id], number: 0, nodes: [] as number[] };
    for (let c = 0; c < 6; c++) {
      const angle = (30 + 60 * c) * Math.PI / 180, nx = x + Math.cos(angle), nz = z + Math.sin(angle);
      const key = `${nx.toFixed(4).replace('-0.0000', '0.0000')},${nz.toFixed(4).replace('-0.0000', '0.0000')}`;
      let v = nodeMap.get(key);
      if (v === undefined) { v = board.vertices.length; nodeMap.set(key, v); board.vertices.push({ id: v, x: nx, z: nz, tiles: [], edges: [], owner: null, level: 0 }); }
      board.vertices[v].tiles.push(id); tile.nodes.push(v);
    }
    for (let c = 0; c < 6; c++) {
      const a = tile.nodes[c], b = tile.nodes[(c + 1) % 6], key = [a, b].sort((u, v) => u - v).join('-');
      let edge = edgeMap.get(key);
      if (edge === undefined) { edge = board.edges.length; edgeMap.set(key, edge); board.edges.push({ id: edge, a, b, tiles: [], owner: null }); board.vertices[a].edges.push(edge); board.vertices[b].edges.push(edge); }
      board.edges[edge].tiles.push(id);
    }
    board.tiles.push(tile);
  }
  const numbers = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  for (let attempt = 0; attempt < 10000; attempt++) {
    const bag = shuffle(numbers); let index = 0;
    for (const t of board.tiles) t.number = t.terrain === 'desert' ? 0 : bag[index++];
    const red = (id: number) => [6, 8].includes(board.tiles[id].number);
    if (!board.edges.some(e => e.tiles.length === 2 && e.tiles.every(red))) break;
  }
  const coast = board.edges.filter(e => e.tiles.length === 1).sort((a, b) => {
    const angle = (e: Edge) => Math.atan2(board.vertices[e.a].z + board.vertices[e.b].z, board.vertices[e.a].x + board.vertices[e.b].x);
    return angle(a) - angle(b);
  });
  const ports = shuffle<Port>(['any', 'any', 'any', 'any', 'wood', 'brick', 'grain', 'wool', 'ore']);
  [0, 3, 7, 10, 13, 17, 20, 23, 27].forEach((i, p) => { const e = coast[i]; e.port = ports[p]; board.vertices[e.a].port = ports[p]; board.vertices[e.b].port = ports[p]; });
  return board;
}
export function neighbor(board: Board, e: Edge, v: number): Vertex { return board.vertices[e.a === v ? e.b : e.a]; }
