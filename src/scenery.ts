import * as T from 'three';
import type { Board, Port, Terrain } from '../shared/types';
import { wheatField } from './wheat';
import { forest } from './forest';
import { meadow } from './meadow';
import { mountainHeight, mountainMaterial, mountainGround, mountainDetails } from './mountains';

export const SEA = '#14576c';
export const TERRAIN_NAMES: Record<Terrain, string> = { wood: 'Bosque · Madera', wool: 'Pradera · Lana', grain: 'Cultivo · Trigo', brick: 'Cerros · Arcilla', ore: 'Cordillera · Mineral', desert: 'Desierto' };
export const random = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export const material = (color: T.ColorRepresentation, options = {}) => new T.MeshStandardMaterial({ color, roughness: .93, ...options });
export function mesh(parent: T.Object3D, geometry: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, mat); object.position.set(x, y, z); object.castShadow = true; object.receiveShadow = true; parent.add(object); return object;
}
const smooth = (a: number, b: number, t: number) => { const v = T.MathUtils.clamp((t - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
function noise(x: number, z: number, seed: number) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return T.MathUtils.lerp(T.MathUtils.lerp(random(i * 37 + j * 313 + seed), random((i + 1) * 37 + j * 313 + seed), u), T.MathUtils.lerp(random(i * 37 + (j + 1) * 313 + seed), random((i + 1) * 37 + (j + 1) * 313 + seed), u), v);
}
const hexRadius = (x: number, z: number) => Math.max(Math.abs(x) / .8660254, (Math.abs(x) * .5 + Math.abs(z) * .8660254) / .8660254);
export function heightAt(type: Terrain, x: number, z: number, seed: number): number {
  if (type === 'ore') return mountainHeight(x, z, seed);
  const radius = Math.hypot(x, z), center = smooth(.28, .38, radius), edge = 1 - smooth(.76, .96, hexRadius(x, z));
  const soft = noise(x * 3 + 10, z * 3 + 10, seed), detail = noise(x * 15 + 10, z * 15 + 10, seed + 5);
  let h = .035 + .035 * soft;
  if (type === 'brick') {
    const peaks = [[-.42, -.19, .37, .49], [.42, -.10, .45, .47], [-.15, .47, .30, .44]];
    h += Math.max(...peaks.map(([px, pz, height, width]) => height * Math.pow(Math.max(0, 1 - Math.hypot(x - px, z - pz) / width), .65)));
    h += soft * .1 + (detail - .5) * .055;
  } else if (type === 'desert') h = .08 + .09 * Math.sin(x * 6 + Math.sin(z * 3)) * Math.cos(z * 3) + .04 * soft;
  else if (type === 'wool' || type === 'wood') h += .12 * soft;
  return .19 + Math.max(0, h) * center * edge;
}

const COLORS: Record<Terrain, [string, string]> = {
  wood: ['#3d422d', '#74734d'], wool: ['#486332', '#8c9b5c'], grain: ['#897341', '#bca063'],
  brick: ['#9f5836', '#cf9568'], ore: ['#4e6060', '#a7ada0'], desert: ['#c1a36c', '#e3cb99'],
};
const surfaceCanvases = new Map<Terrain, HTMLCanvasElement>();
function surfaceTexture(type: Terrain) {
  const cached = surfaceCanvases.get(type); if (cached) { const texture = new T.CanvasTexture(cached); texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 4; return texture; }
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512; const c = canvas.getContext('2d')!;
  const [low, high] = COLORS[type].map(v => new T.Color(v)); const img = c.createImageData(512, 512);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const fine = random(x + y * 512), broad = noise(x / 35, y / 35, 741), speck = .26 + broad * .48 + fine * .23;
    const color = low.clone().lerp(high, speck).convertLinearToSRGB(); const i = (y * 512 + x) * 4;
    img.data[i] = color.r * 255; img.data[i + 1] = color.g * 255; img.data[i + 2] = color.b * 255; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  if (type === 'wood') {
    for (let i = 0; i < 5200; i++) { const x = random(i * 17) * 512, y = random(i * 31) * 512; c.fillStyle = ['#a6975a55', '#5c683b66', '#c0a47544', '#494b2d55'][i % 4]; c.beginPath(); c.ellipse(x, y, 1 + random(i * 3) * 2, .6 + random(i * 5), random(i * 7) * Math.PI, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 190; i++) { const x = random(i * 43) * 512, y = random(i * 67) * 512; c.strokeStyle = '#4d402a77'; c.lineWidth = .8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + random(i * 3) * 13 - 6, y + random(i * 5) * 17); c.stroke(); }
  } else if (type === 'wool') {
    for (let i = 0; i < 7500; i++) { const x = random(i * 3) * 512, y = random(i * 7) * 512; c.strokeStyle = i % 3 ? '#b8bc6835' : '#2f542c55'; c.lineWidth = .7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 1.2, y - 2 - random(i) * 4); c.stroke(); }
    for (let i = 0; i < 44; i++) { const x = random(i * 17) * 512, y = random(i * 23) * 512, r = 8 + random(i * 31) * 34, shade = c.createRadialGradient(x, y, 0, x, y, r); shade.addColorStop(0, i % 4 ? '#71813e24' : '#9b88613a'); shade.addColorStop(1, '#6a773500'); c.fillStyle = shade; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  } else if (type === 'grain') {
    for (let x = 0; x < 512; x += 27) { c.strokeStyle = '#70562f48'; c.lineWidth = 3; c.beginPath(); for (let y = 0; y <= 512; y += 12) { const px = x + Math.sin(y / 100) * 4; y ? c.lineTo(px, y) : c.moveTo(px, y); } c.stroke(); }
    for (let i = 0; i < 1500; i++) { const x = random(i * 3) * 512, y = random(i * 7) * 512; c.strokeStyle = i % 3 ? '#dbc38938' : '#856e3d40'; c.lineWidth = .7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + random(i) * 4 - 2, y - 2 - random(i * 5) * 5); c.stroke(); }
  } else if (type === 'desert') {
    c.strokeStyle = '#a98b5144'; c.lineWidth = 1; for (let y = 0; y < 512; y += 10) { c.beginPath(); for (let x = 0; x < 512; x += 8) { const py = y + Math.sin(x / 65 + y / 90) * 8; x ? c.lineTo(x, py) : c.moveTo(x, py); } c.stroke(); }
  } else {
    for (let i = 0; i < 1100; i++) { const x = random(i * 3) * 512, y = random(i * 7) * 512; c.strokeStyle = type === 'ore' ? '#303c3f40' : '#70402450'; c.lineWidth = .7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + random(i) * 18, y + random(i * 9) * 8); c.stroke(); }
  }
  surfaceCanvases.set(type, canvas); const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 4; return texture;
}
export function terrainMaterials(): Record<Terrain, T.MeshStandardMaterial> {
  return Object.fromEntries(Object.keys(COLORS).map(key => [key, key === 'ore' ? mountainMaterial() : material('#ffffff', { map: surfaceTexture(key as Terrain), vertexColors: true, roughness: 1 })])) as Record<Terrain, T.MeshStandardMaterial>;
}

/** Divido los hexágonos para que el relieve tenga volumen en las dos vistas. */
export function ground(type: Terrain, seed: number, mat: T.Material): T.Mesh {
  if (type === 'ore') return mountainGround(seed, mat);
  const positions: number[] = [], colors: number[] = [], uv: number[] = []; const base = new T.Color('#ffffff'), shadow = new T.Color('#b5b8a6');
  function vertex(x: number, z: number) {
    const y = heightAt(type, x, z, seed), n = noise(x * 7 + 10, z * 7 + 10, seed), color = base.clone().lerp(shadow, .12 + n * .2);
    positions.push(x, y, z); colors.push(color.r, color.g, color.b); uv.push(x / 2 + .5, z / 2 + .5);
  }
  const n = 18;
  for (let sector = 0; sector < 6; sector++) {
    const a = (30 + sector * 60) * Math.PI / 180, b = a + Math.PI / 3;
    const point = (i: number, j: number) => [(.974 * Math.cos(a) * i + .974 * Math.cos(b) * j) / n, (.974 * Math.sin(a) * i + .974 * Math.sin(b) * j) / n];
    const tri = (v: number[][]) => { for (const [x, z] of v) vertex(x, z); };
    for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) { tri([point(i, j), point(i, j + 1), point(i + 1, j)]); if (i + j < n - 1) tri([point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)]); }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const object = new T.Mesh(geo, mat); object.castShadow = true; object.receiveShadow = true; return object;
}

interface Instance { position: [number, number, number]; scale: [number, number, number]; rotation?: [number, number, number]; color?: string }
class Scatter {
  private batches = new Map<string, { geometry: T.BufferGeometry; mat: T.Material; values: Instance[]; shadows: boolean }>();
  constructor(private parent: T.Object3D) {}
  register(key: string, geometry: T.BufferGeometry, mat: T.Material, shadows = true) { this.batches.set(key, { geometry, mat, values: [], shadows }); }
  add(key: string, position: Instance['position'], scale: Instance['scale'], color?: string, rotation?: Instance['rotation']) { this.batches.get(key)!.values.push({ position, scale, color, rotation }); }
  finish() {
    const dummy = new T.Object3D();
    for (const batch of this.batches.values()) { if (!batch.values.length) { batch.geometry.dispose(); batch.mat.dispose(); continue; } const object = new T.InstancedMesh(batch.geometry, batch.mat, batch.values.length); object.castShadow = batch.shadows; object.receiveShadow = true;
      batch.values.forEach((v, i) => { dummy.position.set(...v.position); dummy.scale.set(...v.scale); dummy.rotation.set(...(v.rotation || [0, 0, 0])); dummy.updateMatrix(); object.setMatrixAt(i, dummy.matrix); if (v.color) object.setColorAt(i, new T.Color(v.color)); }); object.instanceMatrix.needsUpdate = true; this.parent.add(object);
    }
  }
}
function positions(seed: number, count: number) {
  const out: { x: number; z: number; i: number }[] = [];
  for (let i = 0; out.length < count && i < count * 8; i++) { const x = (random(seed * 113 + i * 9) - .5) * 1.6, z = (random(seed * 197 + i * 7) - .5) * 1.6; if (hexRadius(x, z) > .81 || Math.hypot(x, z) < .32) continue; out.push({ x, z, i }); }
  return out;
}
export function populateTerrain(parent: T.Group, type: Terrain, seed: number) {
  const s = new Scatter(parent), height = (x: number, z: number) => heightAt(type, x, z, seed);
  if (type === 'wood') {
    forest(parent, seed, height, random);
  } else if (type === 'grain') {
    wheatField(parent, seed, height, random);
    barn(parent, .49, height(.49, .42), .42, seed % 2 === 0); fence(parent, -.68, height(-.68, 0), .02, .60, .08);
  } else if (type === 'wool') {
    meadow(parent, seed, height, random);
  } else if (type === 'ore') {
    mountainDetails(parent, seed);
  } else if (type === 'brick') {
    s.register('rocks', new T.DodecahedronGeometry(1, 0), material('#ffffff'));
    for (const { x, z, i } of positions(seed, 27)) { const r = .035 + random(i + seed) * .065, y = height(x, z); s.add('rocks', [x, y + .025, z], [r, r * .8, r * .7], i % 2 ? '#b47349' : '#d49a6a', [0, random(i) * 6, .3]); }
    s.finish(); mesh(parent, new T.BoxGeometry(.13, .065, .09), material('#a75d3e'), .55, height(.55, .4) + .03, .4); mesh(parent, new T.BoxGeometry(.13, .065, .09), material('#bd8156'), .48, height(.48, .46) + .03, .46);
  } else {
    s.register('stones', new T.DodecahedronGeometry(1, 0), material('#c1ad83')); for (const { x, z, i } of positions(seed, 12)) s.add('stones', [x, height(x, z), z], [.02 + random(i) * .02, .025, .02]); s.finish();
    const cactus = material('#647c4d'); const x = -.48, z = -.27, y = height(x, z); mesh(parent, new T.CylinderGeometry(.025, .032, .23, 7), cactus, x, y + .11, z); const arm = mesh(parent, new T.CylinderGeometry(.015, .018, .11, 6), cactus, x + .045, y + .105, z); arm.rotation.z = Math.PI / 2; mesh(parent, new T.CylinderGeometry(.016, .02, .10, 6), cactus, x + .09, y + .15, z);
  }
}
function fence(parent: T.Object3D, x: number, y: number, z: number, length: number, angle: number) { const group = new T.Group(); group.position.set(x, y, z); group.rotation.y = angle; parent.add(group); const wood = material('#988866'); for (let i = 0; i <= 3; i++) mesh(group, new T.BoxGeometry(.018, .10, .018), wood, i * length / 3 - length / 2, .05, 0); for (const h of [.04, .08]) mesh(group, new T.BoxGeometry(length, .014, .014), wood, 0, h, 0); }
function fallenLogs(parent: T.Object3D, x: number, y: number, z: number) { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = .5; parent.add(g); for (let i = 0; i < 3; i++) { const log = mesh(g, new T.CylinderGeometry(.035, .035, .23, 8), material('#735735'), (i % 2) * .06, .035 + Math.floor(i / 2) * .055, 0); log.rotation.x = Math.PI / 2; const face = mesh(g, new T.CircleGeometry(.027, 8), material('#c5a873'), (i % 2) * .06, .035 + Math.floor(i / 2) * .055, .117); face.rotation.y = 0; } }
function roof(parent: T.Object3D, width: number, height: number, depth: number, mat: T.Material, x: number, y: number, z: number) { const shape = new T.Shape(); shape.moveTo(-width / 2, 0); shape.lineTo(0, height); shape.lineTo(width / 2, 0); shape.closePath(); return mesh(parent, new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), mat, x, y, z - depth / 2); }
function barn(parent: T.Object3D, x: number, y: number, z: number, windmill: boolean) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = -.35; parent.add(g); mesh(g, new T.BoxGeometry(.19, .15, .22), material('#c8b58c'), 0, .075, 0); roof(g, .24, .11, .27, material('#73634a'), 0, .15, 0); mesh(g, new T.BoxGeometry(.065, .10, .008), material('#66573b'), 0, .05, .114);
  if (windmill) { mesh(g, new T.CylinderGeometry(.04, .07, .24, 8), material('#d7c7a2'), -.15, .12, .02); const hub = new T.Group(); hub.position.set(-.15, .24, .08); hub.rotation.z = .4; g.add(hub); for (let i = 0; i < 4; i++) { const sail = mesh(hub, new T.BoxGeometry(.026, .15, .008), material('#cfc0a1'), 0, .095, 0); const piv = new T.Group(); hub.remove(sail); piv.rotation.z = i * Math.PI / 2; piv.add(sail); hub.add(piv); } }
}

export function settlement(parent: T.Object3D, color: string, level: number, x: number, z: number) {
  const g = new T.Group(); g.position.set(x, .24, z); g.rotation.y = Math.PI / 6; parent.add(g); const plaster = material('#ebdfbc'), trim = material('#705c43'), paint = material(color), dark = material('#354b43');
  mesh(g, new T.CylinderGeometry(.21, .22, .04, 16), material('#a79e83'), 0, .01, 0); mesh(g, new T.BoxGeometry(.21, .22, .24), plaster, 0, .14, 0); roof(g, .29, .19, .32, paint, 0, .25, 0);
  for (const dx of [-.092, .092]) mesh(g, new T.BoxGeometry(.016, .22, .012), trim, dx, .14, .125); mesh(g, new T.BoxGeometry(.21, .014, .012), trim, 0, .19, .125); mesh(g, new T.BoxGeometry(.05, .105, .012), dark, -.02, .08, .127); mesh(g, new T.BoxGeometry(.045, .045, .014), material('#e8c77a'), .061, .21, .129); mesh(g, new T.BoxGeometry(.045, .12, .05), trim, -.064, .33, -.06);
  const banner = mesh(g, new T.BoxGeometry(.16, .023, .015), paint, 0, .035, .15); banner.rotation.y = .1;
  if (level === 2) { mesh(g, new T.BoxGeometry(.16, .43, .18), plaster, .19, .23, -.03); mesh(g, new T.ConeGeometry(.16, .22, 4), paint, .19, .55, -.03).rotation.y = Math.PI / 4; mesh(g, new T.BoxGeometry(.045, .08, .012), dark, .19, .35, .065); mesh(g, new T.BoxGeometry(.012, .09, .012), trim, .19, .72, -.03); mesh(g, new T.BoxGeometry(.055, .012, .012), trim, .19, .74, -.03); }
}
export function road(parent: T.Object3D, color: string, x: number, z: number, angle: number, ghost = false) {
  const g = new T.Group(); g.position.set(x, .245, z); g.rotation.y = angle; parent.add(g); const paint = material(color, ghost ? { transparent: true, opacity: .7, emissive: color, emissiveIntensity: .3 } : {});
  const surface = mesh(g, new T.BoxGeometry(.13, .065, .80), paint, 0, .035, 0);
  if (!ghost) { for (const offset of [-.31, .31]) mesh(g, new T.BoxGeometry(.085, .14, .06), paint, 0, .08, offset); for (let i = -3; i <= 3; i++) mesh(g, new T.BoxGeometry(.145, .018, .045), material('#dfc69a'), 0, .078, i * .10); }
  return surface;
}
export function sprite(text: string, color = '#f7e8be', width = .8) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const ctx = c.getContext('2d')!; ctx.font = 'bold 58px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = '#163d43'; ctx.shadowBlur = 5; ctx.fillStyle = color; ctx.fillText(text, 128, 64); const object = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false })); object.scale.set(width, width / 2, 1); return object; }

function sailTexture(port: Port) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const ctx = c.getContext('2d')!; ctx.fillStyle = '#e6d7b4'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) { ctx.fillStyle = i % 2 ? '#8a7c4a10' : '#fff5d420'; ctx.fillRect(random(i) * 256, random(i * 7) * 256, 1, 3); }
  ctx.strokeStyle = '#ad9b78'; ctx.lineWidth = 3; ctx.strokeRect(9, 9, 238, 238); ctx.fillStyle = '#4d533e'; ctx.strokeStyle = '#4d533e'; ctx.lineWidth = 10;
  if (port === 'any') { ctx.font = 'bold 150px Georgia'; ctx.textAlign = 'center'; ctx.fillText('?', 128, 186); }
  else if (port === 'wood') { for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(80 + i * 45, 165 - (i % 2) * 30); ctx.rotate(-.65); ctx.fillStyle = '#766044'; ctx.fillRect(-15, -75, 30, 110); ctx.fillStyle = '#bfa47c'; ctx.beginPath(); ctx.ellipse(0, 35, 15, 9, 0, 0, 7); ctx.fill(); ctx.restore(); } }
  else if (port === 'grain') { ctx.strokeStyle = '#8c7138'; ctx.lineWidth = 7; for (let i = 0; i < 3; i++) { const x = 95 + i * 33; ctx.beginPath(); ctx.moveTo(128, 218); ctx.lineTo(x, 58 + Math.abs(i - 1) * 16); ctx.stroke(); for (let j = 0; j < 4; j++) { ctx.fillStyle = '#a18238'; ctx.beginPath(); ctx.ellipse(x - 9, 75 + j * 19, 7, 15, -.7, 0, 7); ctx.ellipse(x + 9, 75 + j * 19, 7, 15, .7, 0, 7); ctx.fill(); } } }
  else if (port === 'wool') { ctx.fillStyle = '#f7f0d9'; for (const [x, y] of [[96, 130], [125, 110], [157, 130], [118, 153], [150, 155]]) { ctx.beginPath(); ctx.arc(x, y, 28, 0, 7); ctx.fill(); } ctx.fillStyle = '#50513d'; ctx.beginPath(); ctx.ellipse(183, 142, 20, 25, -.3, 0, 7); ctx.fill(); }
  else if (port === 'brick') { ctx.fillStyle = '#9e5f3d'; ctx.fillRect(51, 131, 85, 45); ctx.fillRect(140, 131, 64, 45); ctx.fillRect(97, 82, 80, 45); }
  else { ctx.fillStyle = '#596762'; ctx.beginPath(); ctx.moveTo(49, 178); ctx.lineTo(80, 103); ctx.lineTo(150, 73); ctx.lineTo(202, 139); ctx.lineTo(167, 186); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#afbaab'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(80, 104); ctx.lineTo(120, 140); ctx.lineTo(166, 186); ctx.moveTo(120, 140); ctx.lineTo(151, 74); ctx.stroke(); }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; return tex;
}
export interface FloatingBoat { group: T.Group; y: number; phase: number }
function spar(parent: T.Object3D, from: T.Vector3, to: T.Vector3, radius: number, mat: T.Material) {
  const piece = mesh(parent, new T.CylinderGeometry(radius * .8, radius, from.distanceTo(to), 7), mat);
  piece.position.copy(from).add(to).multiplyScalar(.5); piece.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize()); return piece;
}
function cord(parent: T.Object3D, points: T.Vector3[], color = '#d4c39b', radius = .0035, closed = false) {
  return mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points, closed), Math.max(12, points.length * 5), radius, 4, closed), material(color));
}
function triangularSail(parent: T.Object3D, corners: [T.Vector3, T.Vector3, T.Vector3], accent: string, bulge: number) {
  const positions: number[] = [], colors: number[] = [], n = 12;
  const linen = new T.Color('#fff2ce'), edge = new T.Color(accent);
  const point = (i: number, j: number) => {
    const u = i / n, v = j / n, w = 1 - u - v;
    const p = corners[0].clone().multiplyScalar(w).addScaledVector(corners[1], u).addScaledVector(corners[2], v);
    p.x += bulge * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * Math.sin(Math.PI * w) * 2;
    const color = w < .10 ? edge.clone() : linen.clone().multiplyScalar(.94 + w * .06);
    positions.push(p.x, p.y, p.z); colors.push(color.r, color.g, color.b);
  };
  for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) {
    point(i, j); point(i + 1, j); point(i, j + 1);
    if (i + j < n - 1) { point(i + 1, j); point(i + 1, j + 1); point(i, j + 1); }
  }
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); geometry.computeVertexNormals();
  mesh(parent, geometry, material('#ffffff', { vertexColors: true, side: T.DoubleSide, roughness: 1 }));
  cord(parent, [...corners, corners[0]], '#c7b68e', .003);
  for (const level of [.34, .65]) {
    const a = corners[0].clone().lerp(corners[1], level), b = corners[0].clone().lerp(corners[2], level), middle = a.clone().lerp(b, .5); middle.x += bulge * .30;
    cord(parent, [a, middle, b], '#d8caac', .002);
  }
}
function harborBadge(port: Port) {
  const canvas = document.createElement('canvas'); canvas.width = 192; canvas.height = 252; const c = canvas.getContext('2d')!;
  c.fillStyle = '#f7edcf'; c.strokeStyle = '#b29358'; c.lineWidth = 5; c.beginPath(); c.roundRect(17, 15, 158, 220, 58); c.fill(); c.stroke();
  c.save(); c.beginPath(); c.arc(96, 93, 62, 0, Math.PI * 2); c.clip(); const icon = sailTexture(port); c.drawImage(icon.image, 33, 30, 126, 126); icon.dispose(); c.restore();
  c.strokeStyle = '#d7c59c'; c.lineWidth = 2; c.beginPath(); c.moveTo(43, 164); c.lineTo(149, 164); c.stroke();
  c.fillStyle = '#38534e'; c.font = 'bold 51px Georgia'; c.textAlign = 'center'; c.fillText(port === 'any' ? '3:1' : '2:1', 96, 214);
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  const badge = new T.Sprite(new T.SpriteMaterial({ map: texture, depthTest: false, toneMapped: false })); badge.scale.set(.37, .485, 1); return badge;
}
export function harbor(parent: T.Object3D, port: Port, x: number, z: number, index: number): FloatingBoat {
  const accent = { any: '#295b6a', wood: '#52755a', brick: '#a26350', wool: '#78936a', grain: '#a98b43', ore: '#4b7182' }[port];
  const angle = Math.atan2(x, z), dock = new T.Group(); dock.position.set(x, .04, z); dock.rotation.y = angle; parent.add(dock);
  const timber = material('#a28a60'), brass = material('#c4a56b', { metalness: .35, roughness: .55 }), darkWood = material('#5f4633');
  for (let i = 0; i < 7; i++) mesh(dock, new T.BoxGeometry(.34, .038, .071), timber, 0, .08, i * .079 + .08);
  for (const dx of [-.15, .15]) for (const dz of [.08, .52]) { mesh(dock, new T.CylinderGeometry(.025, .032, .42, 8), darkWood, dx, -.005, dz); mesh(dock, new T.CylinderGeometry(.03, .03, .025, 8), brass, dx, .18, dz); }
  for (let i = 0; i < 3; i++) mesh(dock, new T.TorusGeometry(.039 + i * .008, .005, 4, 16), material('#d1bb8b'), -.06, .108 + i * .003, .30).rotation.x = Math.PI / 2;
  const group = new T.Group(), len = Math.hypot(x, z); group.position.set(x + x / len * 1.00, -.075, z + z / len * 1.00); group.rotation.y = angle + Math.PI / 2 - .16; parent.add(group);

  // Casco curvo, proa en punta y cubierta de madera.
  const outline = [new T.Vector3(0, 0, .70), new T.Vector3(-.11, 0, .50), new T.Vector3(-.21, 0, .20), new T.Vector3(-.235, 0, -.22), new T.Vector3(-.17, 0, -.52), new T.Vector3(0, 0, -.61), new T.Vector3(.17, 0, -.52), new T.Vector3(.235, 0, -.22), new T.Vector3(.21, 0, .20), new T.Vector3(.11, 0, .50)];
  const curve = new T.CatmullRomCurve3(outline, true), rim = curve.getPoints(48).slice(0, -1), positions: number[] = [], indices: number[] = [];
  const rings = [[-.055, .37, .84], [.035, .80, .96], [.145, 1, 1], [.185, 1, 1]];
  for (const [y, width, length] of rings) for (const p of rim) positions.push(p.x * width, y, p.z * length);
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < rim.length; i++) { const a = r * rim.length + i, b = r * rim.length + (i + 1) % rim.length, c = a + rim.length, d = b + rim.length; indices.push(a, c, b, b, c, d); }
  const hull = new T.BufferGeometry(); hull.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); hull.setIndex(indices); hull.computeVertexNormals(); hull.addGroup(0, rim.length * 12, 0); hull.addGroup(rim.length * 12, rim.length * 6, 1);
  const shell = new T.Mesh(hull, [material(accent), material('#e3d4a7')]); shell.castShadow = true; shell.receiveShadow = true; group.add(shell);
  const deckShape = new T.Shape(rim.map(p => new T.Vector2(p.x * .94, -p.z * .98))); const deckGeometry = new T.ShapeGeometry(deckShape); deckGeometry.rotateX(-Math.PI / 2); mesh(group, deckGeometry, material('#bd9b65'), 0, .185, 0);
  for (const offset of [-.12, -.06, 0, .06, .12]) mesh(group, new T.BoxGeometry(.006, .004, 1.02 - Math.abs(offset) * 2.1), material('#92754f'), offset, .189, -.015);
  cord(group, rim.map(p => new T.Vector3(p.x, .197, p.z)), '#e9d9b5', .012, true);
  cord(group, rim.map(p => new T.Vector3(p.x * .86, .05, p.z * .97)), '#c0a16b', .007, true);

  // Cabina, ventanas, ojos de buey y espacio en la popa.
  mesh(group, new T.BoxGeometry(.235, .105, .255), material('#f3e6c7'), 0, .237, -.25);
  mesh(group, new T.BoxGeometry(.27, .024, .29), material(accent), 0, .301, -.25);
  for (const side of [-1, 1]) { mesh(group, new T.BoxGeometry(.009, .043, .12), material('#294f58', { roughness: .3 }), side * .121, .252, -.25); const frame = mesh(group, new T.TorusGeometry(.025, .0055, 5, 16), brass, side * .233, .11, -.18); frame.rotation.y = Math.PI / 2; mesh(group, new T.CircleGeometry(.02, 14), material('#26464a'), side * .235, .11, -.18).rotation.y = side * Math.PI / 2; }
  mesh(group, new T.BoxGeometry(.12, .012, .15), darkWood, 0, .199, -.46);
  for (const side of [-1, 1]) for (const z of [-.40, .10, .43]) spar(group, new T.Vector3(side * .17, .20, z), new T.Vector3(side * .17, .285, z), .005, brass);
  for (const side of [-1, 1]) cord(group, [new T.Vector3(side * .14, .28, -.49), new T.Vector3(side * .21, .29, -.12), new T.Vector3(side * .17, .28, .38), new T.Vector3(0, .28, .65)], '#d5c6a1', .003);

  const mast = new T.Vector3(0, 1.40, -.055);
  spar(group, new T.Vector3(0, .19, -.055), mast, .012, darkWood);
  spar(group, new T.Vector3(0, .37, -.055), new T.Vector3(.025, .36, -.58), .008, brass);
  spar(group, new T.Vector3(0, .23, .55), new T.Vector3(0, .26, .78), .010, darkWood);
  triangularSail(group, [new T.Vector3(.012, 1.33, -.06), new T.Vector3(.012, .385, -.06), new T.Vector3(.025, .37, -.58)], accent, .10);
  triangularSail(group, [new T.Vector3(-.012, 1.20, -.025), new T.Vector3(-.012, .355, .08), new T.Vector3(-.035, .30, .69)], '#c6a774', -.09);
  cord(group, [mast, new T.Vector3(0, .26, .78)], '#d7c59e', .003);
  cord(group, [mast, new T.Vector3(0, .21, -.56)], '#d7c59e', .003);
  for (const side of [-1, 1]) cord(group, [mast, new T.Vector3(side * .21, .20, -.03)], '#d7c59e', .0025);
  const flagGeometry = new T.BufferGeometry(); flagGeometry.setAttribute('position', new T.Float32BufferAttribute([0, 1.41, -.055, .015, 1.39, -.27, 0, 1.34, -.055], 3)); flagGeometry.computeVertexNormals(); mesh(group, flagGeometry, material(accent, { side: T.DoubleSide }));
  const badge = harborBadge(port); badge.position.set(0, 1.76, 0); group.add(badge);
  return { group, y: -.075, phase: index * 1.4 };
}

export function ocean(board: Board) {
  const uniforms = { time: { value: 0 }, centers: { value: board.tiles.map(t => new T.Vector2(t.x, t.z)) } };
  const shader = new T.ShaderMaterial({ uniforms, vertexShader: `varying vec2 world; void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec2 world;uniform float time;uniform vec2 centers[19];
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){float t=time*.20;float noise=n(world*2.4+vec2(t,-t*.6))*.6+n(world*5.8-vec2(t*.6,t))*.4;float d=20.;if(length(world)<7.){for(int i=0;i<19;i++){vec2 p=abs(world-centers[i]);d=min(d,max(p.x,p.x*.5+p.y*.8660254)-.866);}}
      vec3 deep=vec3(.004,.055,.095),middle=vec3(.007,.12,.18),shallow=vec3(.08,.31,.29);vec3 color=mix(deep,middle,noise*.65+.25);color=mix(color,shallow,exp(-max(d,0.)*2.8)*.84);
      float waves=sin(world.x*7.+world.y*4.+noise*7.+t*3.)*.5+.5;float sparkle=pow(max(0.,waves),17.)*smoothstep(.48,.85,noise);color+=vec3(.045,.075,.075)*sparkle;
      float foam=(1.-smoothstep(.03,.16,d+sin(time+world.x*5.)*.025))*smoothstep(-.06,.02,d);float ring=pow(max(0.,sin(d*25.-time*1.2+noise*4.)),10.)*exp(-max(d,0.)*4.);color=mix(color,vec3(.70,.84,.77),foam*.65+ring*.15);gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>\n#include <colorspace_fragment>}` });
  const object = new T.Mesh(new T.PlaneGeometry(120, 120), shader); object.rotation.x = -Math.PI / 2; object.position.y = -.17;
  return { object, update: (time: number) => { uniforms.time.value = time; } };
}
