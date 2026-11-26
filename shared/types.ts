import type { AvatarId } from './avatars.js';
export const RESOURCES = ['wood', 'brick', 'wool', 'grain', 'ore'] as const;
export type Resource = typeof RESOURCES[number];
export type Bundle = Record<Resource, number>;
export type Terrain = Resource | 'desert';
export type DevKind = 'knight' | 'point' | 'roads' | 'plenty' | 'monopoly';
export type BuildKind = 'road' | 'settlement' | 'city';
export const LABELS: Record<Resource, string> = { wood: 'Madera', brick: 'Arcilla', wool: 'Lana', grain: 'Trigo', ore: 'Mineral' };
export const DEV_LABELS: Record<DevKind, string> = { knight: 'Caballero', point: 'Punto de victoria', roads: 'Construcción de caminos', plenty: 'Año de abundancia', monopoly: 'Monopolio' };
export const COLORS = ['#dc744a', '#519ab3', '#a4b77d', '#b69bcb'];
export const EMPTY = (): Bundle => ({ wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 });
export const COSTS: Record<BuildKind | 'development', Partial<Bundle>> = {
  road: { wood: 1, brick: 1 }, settlement: { wood: 1, brick: 1, wool: 1, grain: 1 },
  city: { grain: 2, ore: 3 }, development: { wool: 1, grain: 1, ore: 1 },
};
export type Port = Resource | 'any';
export interface Tile { id: number; q: number; r: number; x: number; z: number; terrain: Terrain; number: number; nodes: number[] }
export interface Vertex { id: number; x: number; z: number; tiles: number[]; edges: number[]; owner: number | null; level: 0 | 1 | 2; port?: Port }
export interface Edge { id: number; a: number; b: number; tiles: number[]; owner: number | null; port?: Port }
export interface Board { tiles: Tile[]; vertices: Vertex[]; edges: Edge[] }
export interface DevCard { id: string; kind: DevKind; bought: number }
export interface Player { id: number; name: string; avatar: AvatarId; color: string; bot: boolean; connected: boolean; token: string; resources: Bundle; dev: DevCard[]; knights: number }
export type Phase = 'settlement' | 'setupRoad' | 'roll' | 'action' | 'discard' | 'robber' | 'steal' | 'freeRoad';
export interface Log { id: number; text: string; kind: 'info' | 'dice' | 'build' | 'trade' | 'robber'; player?: number }
export interface Trade { id: string; from: number; give: Bundle; want: Bundle }
export interface Game {
  code: string; host: number; status: 'lobby' | 'setup' | 'playing' | 'finished'; board: Board;
  players: Player[]; turn: number; round: number; turnSerial: number; phase: Phase;
  setupIndex: number; setupVertex: number | null; dice: [number, number] | null;
  robber: number; bank: Bundle; deck: DevKind[]; longestRoad: number | null; largestArmy: number | null;
  discards: Record<number, number>; victims: number[]; returnPhase: 'roll' | 'action';
  freeRoads: number; playedDev: boolean; trade: Trade | null; winner: number | null; log: Log[]; created: number;
}
export interface PublicPlayer { id: number; name: string; avatar: AvatarId; color: string; bot: boolean; connected: boolean; cards: number; development: number; knights: number; points: number; roads: number; settlements: number; cities: number; roadLength: number }
export interface View extends Omit<Game, 'players' | 'deck'> { players: PublicPlayer[]; deckCount: number; self: { id: number; resources: Bundle; dev: DevCard[]; points: number; ports: Port[] } | null; legal: Record<BuildKind, number[]> }
export type Action = { type: string; [key: string]: unknown };
