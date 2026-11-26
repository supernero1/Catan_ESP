import * as T from 'three';

type Random = (seed: number) => number;
type Height = (x: number, z: number) => number;
type Posture = 'graze' | 'stand' | 'rest';

class MeadowGeometry {
  private positions: number[] = []; private normals: number[] = []; private colors: number[] = []; private uv: number[] = [];
  add(source: T.BufferGeometry, position: T.Vector3, scale: T.Vector3, tint: string, rotation = new T.Euler()) {
    const geometry = source.index ? source.toNonIndexed() : source, vertices = geometry.getAttribute('position'), normals = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv');
    const matrix = new T.Matrix4().compose(position, new T.Quaternion().setFromEuler(rotation), scale), normalMatrix = new T.Matrix3().getNormalMatrix(matrix), p = new T.Vector3(), n = new T.Vector3(), color = new T.Color(tint);
    for (let i = 0; i < vertices.count; i++) { p.fromBufferAttribute(vertices, i).applyMatrix4(matrix); n.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix); this.positions.push(p.x, p.y, p.z); this.normals.push(n.x, n.y, n.z); this.colors.push(color.r, color.g, color.b); this.uv.push(uv?.getX(i) || 0, uv?.getY(i) || 0); }
    if (source !== geometry) geometry.dispose();
  }
  triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3, tint: string) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), color = new T.Color(tint);
    for (const p of [a, b, c]) { this.positions.push(p.x, p.y, p.z); this.normals.push(n.x, n.y, n.z); this.colors.push(color.r, color.g, color.b); this.uv.push(0, 0); }
  }
  build() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); return g; }
}
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

function sheepBody(posture: Posture, random: Random) {
  const wool = new MeadowGeometry(), legs = new MeadowGeometry(), sphere = new T.SphereGeometry(1, 9, 6), tuft = new T.IcosahedronGeometry(1, 1), cylinder = new T.CylinderGeometry(1, 1, 1, 6);
  const bodyY = posture === 'rest' ? .085 : .144;
  wool.add(sphere, v(0, bodyY, 0), v(.088, .061, .053), '#e4dcc9');
  // Distribuyo los mechones sobre el cuerpo para darle volumen a la lana.
  for (let i = 0; i < 46; i++) {
    const angle = i * 2.399963, t = 1 - 2 * (i + .5) / 46, r = Math.sqrt(1 - t * t), sy = Math.sin(angle) * r;
    if (sy < -.45) continue;
    const position = v(t * .079, bodyY + sy * .052, Math.cos(angle) * r * .048), size = .014 + random(i * 11) * .006;
    wool.add(tuft, position, v(size * 1.12, size * .85, size), i % 4 ? '#f1ead9' : '#ded4bc', new T.Euler(i * .2, angle, .12));
  }
  wool.add(sphere, v(.073, bodyY + .007, 0), v(.035, .046, .039), '#eee4ce');
  wool.add(tuft, v(-.090, bodyY - .012, 0), v(.020, .026, .018), '#e8dfc9', new T.Euler(0, 0, -.35));
  for (const x of [-.052, .051]) for (const z of [-.032, .032]) {
    if (posture === 'rest') {
      legs.add(cylinder, v(x + .006, .030, z), v(.010, .044, .010), '#aaa18a', new T.Euler(0, 0, 1.1));
      legs.add(sphere, v(x + .025, .018, z), v(.018, .011, .012), '#55564c');
    } else {
      const knee = x > 0 ? .052 : .055, forward = x > 0 && z > 0 ? .013 : 0;
      legs.add(cylinder, v(x, .082, z), v(.010, .060, .010), '#c0b6a0', new T.Euler(0, 0, forward ? -.18 : .04));
      legs.add(cylinder, v(x + forward, .033, z), v(.0068, knee, .0068), '#9c9784');
      for (const side of [-1, 1]) legs.add(sphere, v(x + forward + .003, .009, z + side * .004), v(.011, .010, .0042), '#464b43');
    }
  }
  sphere.dispose(); tuft.dispose(); cylinder.dispose(); return { wool: wool.build(), legs: legs.build() };
}
function sheepHead(dark: boolean) {
  const g = new MeadowGeometry(), sphere = new T.SphereGeometry(1, 9, 6), tuft = new T.IcosahedronGeometry(1, 1);
  const face = dark ? '#64695d' : '#d9cbb4', muzzle = dark ? '#50584d' : '#c0ad92';
  g.add(sphere, v(.018, .001, 0), v(.032, .036, .025), face, new T.Euler(0, 0, -.12));
  g.add(sphere, v(.045, -.019, 0), v(.028, .024, .020), muzzle, new T.Euler(0, 0, .13));
  for (const side of [-1, 1]) {
    g.add(sphere, v(-.004, .017, side * .035), v(.025, .007, .011), face, new T.Euler(side * .25, side * -.36, -.18));
    g.add(sphere, v(-.001, .019, side * .036), v(.018, .0022, .006), '#b89283', new T.Euler(side * .25, side * -.36, -.18));
    g.add(sphere, v(.026, .011, side * .023), v(.0058, .0047, .0028), '#4b4b3a');
    g.add(sphere, v(.027, .0115, side * .025), v(.0028, .0038, .0015), '#161f1b');
    g.add(sphere, v(.028, .013, side * .026), v(.0009, .001, .0005), '#f8f5df');
    g.add(sphere, v(.065, -.019, side * .008), v(.004, .0025, .0025), '#3f473d');
  }
  for (let i = 0; i < 5; i++) g.add(tuft, v(-.009 + (i % 2) * .017, .030 + (i % 3) * .006, (i - 2) * .008), v(.014, .012, .013), i % 2 ? '#e7ddc6' : '#f1ead8');
  sphere.dispose(); tuft.dispose(); return g.build();
}
function fleeceTexture(random: Random) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256; const c = canvas.getContext('2d')!;
  c.fillStyle = '#aaa89e'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2300; i++) { c.strokeStyle = i % 3 ? '#eeece1a0' : '#55584c60'; c.lineWidth = .55; const x = random(i * 7) * 256, y = random(i * 13) * 256, r = 1 + random(i * 17) * 2.1; c.beginPath(); c.arc(x, y, r, random(i) * 3, 4.5 + random(i * 3)); c.stroke(); }
  const texture = new T.CanvasTexture(canvas); texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.repeat.set(2, 2); return texture;
}

function grassGeometry() {
  const g = new MeadowGeometry();
  for (let blade = 0; blade < 6; blade++) {
    const angle = blade * 2.399, height = .030 + (blade % 3) * .012, lean = .008 + (blade % 2) * .007;
    const direction = v(Math.cos(angle), 0, Math.sin(angle)), side = v(-Math.sin(angle), 0, Math.cos(angle));
    const rows: [T.Vector3, T.Vector3][] = [];
    for (let i = 0; i <= 3; i++) { const t = i / 3, center = direction.clone().multiplyScalar(lean * t * t); center.y = t * height; const width = (1 - t) * .0025; rows.push([center.clone().addScaledVector(side, -width), center.clone().addScaledVector(side, width)]); }
    for (let i = 0; i < 3; i++) { g.triangle(rows[i][0], rows[i][1], rows[i + 1][0], blade % 2 ? '#69864b' : '#849858'); g.triangle(rows[i][1], rows[i + 1][1], rows[i + 1][0], blade % 2 ? '#69864b' : '#849858'); }
  }
  return g.build();
}
function flowerGeometry(yellow: boolean) {
  const g = new MeadowGeometry(), sphere = new T.SphereGeometry(1, 5, 4), stem = new T.CylinderGeometry(.001, .0015, .046, 3);
  g.add(stem, v(0, .023, 0), v(1, 1, 1), '#627843');
  for (let i = 0; i < (yellow ? 5 : 8); i++) { const a = i * Math.PI * 2 / (yellow ? 5 : 8); g.add(sphere, v(Math.cos(a) * .006, .048, Math.sin(a) * .006), v(.0035, .0018, .007), yellow ? '#dbc16a' : '#ece7d5', new T.Euler(0, -a, 0)); }
  g.add(sphere, v(0, .050, 0), v(.0035, .0027, .0035), '#bda34e'); sphere.dispose(); stem.dispose(); return g.build();
}
function grassMaterial(time: { value: number }) {
  const material = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, side: T.DoubleSide, roughness: 1 });
  material.onBeforeCompile = shader => {
    shader.uniforms.meadowTime = time; shader.vertexShader = 'uniform float meadowTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 pastureAnchor = vec2(0.0);
      #ifdef USE_INSTANCING
        pastureAnchor = instanceMatrix[3].xz;
      #endif
      float bladeTip = clamp(position.y / .06, 0.0, 1.0);
      transformed.x += sin(meadowTime * 1.2 + pastureAnchor.x * 5.0 + pastureAnchor.y * 3.0) * .007 * bladeTip * bladeTip;
      transformed.z += cos(meadowTime * .95 + pastureAnchor.y * 6.0) * .004 * bladeTip * bladeTip;`);
  };
  material.customProgramCacheKey = () => 'catan-meadow-breeze-v1'; return material;
}

function fieldDetails(parent: T.Group, height: Height) {
  const wood = new T.MeshStandardMaterial({ color: '#968466', roughness: 1 }), dark = new T.MeshStandardMaterial({ color: '#6e6956', roughness: 1 });
  const fence = new T.Group(); fence.position.set(-.43, height(-.43, .49), .49); fence.rotation.y = -.32; parent.add(fence);
  for (let i = 0; i < 5; i++) { const p = new T.Mesh(new T.CylinderGeometry(.008, .012, .115, 6), wood); p.position.set((i - 2) * .135, .055, 0); p.rotation.z = (i % 2 ? 1 : -1) * .035; p.castShadow = true; fence.add(p); }
  for (const y of [.035, .075]) { const rail = new T.Mesh(new T.BoxGeometry(.565, .012, .012), wood); rail.position.y = y; rail.castShadow = true; fence.add(rail); }
  const trough = new T.Group(); trough.position.set(-.50, height(-.50, -.32) + .025, -.32); trough.rotation.y = .5; parent.add(trough);
  for (const z of [-.045, .045]) { const side = new T.Mesh(new T.BoxGeometry(.21, .055, .016), dark); side.position.set(0, .015, z); side.castShadow = true; trough.add(side); }
  for (const x of [-.105, .105]) { const end = new T.Mesh(new T.BoxGeometry(.014, .055, .09), wood); end.position.set(x, .015, 0); trough.add(end); }
  const water = new T.Mesh(new T.PlaneGeometry(.19, .072), new T.MeshStandardMaterial({ color: '#557b78', roughness: .25, metalness: .12 })); water.rotation.x = -Math.PI / 2; water.position.y = .032; trough.add(water);
  for (const x of [-.07, .07]) { const support = new T.Mesh(new T.BoxGeometry(.025, .045, .07), wood); support.position.set(x, -.023, 0); trough.add(support); }
}

interface Sheep { x: number; z: number; scale: number; rotation: number; posture: Posture; lamb: boolean; dark: boolean; phase: number }
export function meadow(parent: T.Group, seed: number, height: Height, random: Random) {
  const sheep: Sheep[] = [], time = { value: 0 }, dummy = new T.Object3D();
  for (let i = 0; i < 1500 && sheep.length < 9; i++) {
    const index = sheep.length, lamb = index >= 7, scale = lamb ? .64 + random(i * 19 + seed) * .08 : .89 + random(i * 23 + seed) * .16;
    const angle = random(i * 31 + seed) * Math.PI * 2, radius = .47 + random(i * 43 + seed) * .25, x = Math.cos(angle) * radius, z = Math.sin(angle) * radius, size = .176 * scale;
    const edge = Math.max(Math.abs(x) / .8660254, (Math.abs(x) * .5 + Math.abs(z) * .8660254) / .8660254);
    if (edge + size / .8660254 > .94 || radius - size < .32 || Math.hypot(x + .50, z + .32) < .17 || sheep.some(p => Math.hypot(p.x - x, p.z - z) < .235 * Math.min(p.scale, scale))) continue;
    sheep.push({ x, z, scale, rotation: random(i * 47 + seed) * Math.PI * 2, posture: index === 2 ? 'rest' : index % 3 === 0 ? 'stand' : 'graze', lamb, dark: index % 3 !== 1, phase: random(i * 53 + seed) * 7 });
  }
  const woolMaterial = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .98, bumpMap: fleeceTexture(random), bumpScale: .0016 });
  const skinMaterial = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .88 });
  for (const posture of ['graze', 'stand', 'rest'] as const) {
    const group = sheep.filter(s => s.posture === posture); if (!group.length) continue;
    const model = sheepBody(posture, random), bodies = new T.InstancedMesh(model.wool, woolMaterial, group.length), legs = new T.InstancedMesh(model.legs, skinMaterial, group.length);
    group.forEach((s, i) => { dummy.position.set(s.x, height(s.x, s.z), s.z); dummy.rotation.set(0, s.rotation, 0); dummy.scale.setScalar(s.scale); dummy.updateMatrix(); bodies.setMatrixAt(i, dummy.matrix); legs.setMatrixAt(i, dummy.matrix); bodies.setColorAt(i, new T.Color(s.lamb ? '#fffaf0' : ['#fff8e8', '#eee3cc', '#fff5df'][i % 3])); });
    bodies.castShadow = bodies.receiveShadow = legs.castShadow = legs.receiveShadow = true; parent.add(bodies, legs);
  }
  const heads: { mesh: T.InstancedMesh; sheep: Sheep[] }[] = [];
  for (const dark of [true, false]) { const group = sheep.filter(s => s.dark === dark); if (!group.length) continue; const batch = new T.InstancedMesh(sheepHead(dark), skinMaterial, group.length); batch.castShadow = batch.receiveShadow = true; parent.add(batch); heads.push({ mesh: batch, sheep: group }); }
  const grass = new T.InstancedMesh(grassGeometry(), grassMaterial(time), 440); let planted = 0;
  for (let i = 0; i < 1200 && planted < 440; i++) { const x = (random(seed * 61 + i * 7) - .5) * 1.64, z = (random(seed * 71 + i * 13) - .5) * 1.64; const edge = Math.max(Math.abs(x) / .8660254, (Math.abs(x) * .5 + Math.abs(z) * .8660254) / .8660254); if (edge > .85 || Math.hypot(x, z) < .32 || Math.hypot(x + .50, z + .32) < .12) continue; const grazed = sheep.some(s => Math.hypot(s.x - x, s.z - z) < .12); dummy.position.set(x, height(x, z), z); dummy.rotation.set(0, random(i * 17) * 7, 0); const size = .55 + random(i * 19) * .60; dummy.scale.set(size, size * (grazed ? .40 : .90 + random(i) * .6), size); dummy.updateMatrix(); grass.setMatrixAt(planted++, dummy.matrix); }
  grass.count = planted; grass.receiveShadow = true; parent.add(grass);
  for (const yellow of [false, true]) { const flowers = new T.InstancedMesh(flowerGeometry(yellow), grassMaterial(time), 20); let count = 0; for (let i = 0; i < 300 && count < 20; i++) { const a = random(seed * 79 + i * 11 + Number(yellow)) * Math.PI * 2, r = .40 + random(i * 23 + seed) * .31, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x + .50, z + .32) < .15 || sheep.some(s => Math.hypot(s.x - x, s.z - z) < .11)) continue; dummy.position.set(x, height(x, z) + .002, z); dummy.rotation.set(0, a, -.10); dummy.scale.setScalar(.6 + random(i * 31) * .55); dummy.updateMatrix(); flowers.setMatrixAt(count++, dummy.matrix); } flowers.count = count; flowers.receiveShadow = true; parent.add(flowers); }
  fieldDetails(parent, height);
  const animate = (elapsed: number) => {
    time.value = elapsed + seed * .29;
    for (const batch of heads) {
      batch.sheep.forEach((s, i) => {
        const graze = s.posture === 'graze', pivot = v(.089, graze ? .123 : s.posture === 'rest' ? .135 : .184, 0), tilt = graze ? -.90 + Math.sin(elapsed * .63 + s.phase) * .065 : Math.sin(elapsed * .30 + s.phase) * .035;
        pivot.applyAxisAngle(v(0, 1, 0), s.rotation).multiplyScalar(s.scale); pivot.add(v(s.x, height(s.x, s.z), s.z));
        dummy.position.copy(pivot); dummy.rotation.set(0, s.rotation, tilt); dummy.scale.setScalar(s.scale * (s.lamb ? 1.12 : 1)); dummy.updateMatrix(); batch.mesh.setMatrixAt(i, dummy.matrix);
      }); batch.mesh.instanceMatrix.needsUpdate = true;
    }
  };
  animate(0); parent.userData.updateMeadow = animate;
}
