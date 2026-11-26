import * as T from 'three';

type Random = (seed: number) => number;
type Height = (x: number, z: number) => number;
type Species = 'oak' | 'birch' | 'fir';

class ForestGeometry {
  private vertices: number[] = []; private normals: number[] = []; private colors: number[] = []; private uv: number[] = [];
  append(source: T.BufferGeometry, matrix: T.Matrix4, tint = '#ffffff') {
    const geometry = source.index ? source.toNonIndexed() : source;
    const positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv');
    const p = new T.Vector3(), normal = new T.Vector3(), normalMatrix = new T.Matrix3().getNormalMatrix(matrix), color = new T.Color(tint);
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i).applyMatrix4(matrix); normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
      this.vertices.push(p.x, p.y, p.z); this.normals.push(normal.x, normal.y, normal.z); this.colors.push(color.r, color.g, color.b); this.uv.push(uv?.getX(i) || 0, uv?.getY(i) || 0);
    }
    if (source !== geometry) geometry.dispose();
  }
  triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3, tint: string) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), color = new T.Color(tint);
    for (const p of [a, b, c]) { this.vertices.push(p.x, p.y, p.z); this.normals.push(n.x, n.y, n.z); this.colors.push(color.r, color.g, color.b); this.uv.push(0, 0); }
  }
  branch(from: T.Vector3, to: T.Vector3, radius: number, tint = '#ffffff') {
    const geometry = new T.CylinderGeometry(radius * .35, radius, from.distanceTo(to), 6, 2);
    const matrix = new T.Matrix4().compose(from.clone().add(to).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize()), new T.Vector3(1, 1, 1));
    this.append(geometry, matrix, tint); geometry.dispose();
  }
  leaf(center: T.Vector3, length: number, width: number, rotation: T.Euler, tint: string) {
    const matrix = new T.Matrix4().compose(center, new T.Quaternion().setFromEuler(rotation), new T.Vector3(1, 1, 1));
    const points = [new T.Vector3(0, 0, -length / 2), new T.Vector3(-width / 2, 0, -.002), new T.Vector3(0, 0, length / 2), new T.Vector3(width / 2, 0, .002), new T.Vector3(0, width * .18, 0)].map(p => p.applyMatrix4(matrix));
    for (let i = 0; i < 4; i++) this.triangle(points[4], points[i], points[(i + 1) % 4], tint);
  }
  finish() {
    const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3)); geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3)); geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3)); geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); return geometry;
  }
}

const barkCanvases = new Map<Species, HTMLCanvasElement>();
function barkTexture(species: Species, random: Random) {
  let canvas = barkCanvases.get(species);
  if (!canvas) {
    canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 512; const c = canvas.getContext('2d')!;
    c.fillStyle = species === 'birch' ? '#c9c8b7' : species === 'fir' ? '#75604b' : '#796550'; c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 2700; i++) {
      const x = random(i * 17) * 256, y = random(i * 31) * 512;
      c.strokeStyle = species === 'birch' ? i % 3 ? '#f4efdb99' : '#62645990' : i % 3 ? '#b29a7166' : '#322f2566';
      c.lineWidth = .5 + random(i) * 1.3; c.beginPath(); c.moveTo(x, y);
      if (species === 'birch') c.lineTo(x + 2 + random(i * 11) * 10, y + .8);
      else c.bezierCurveTo(x - 1, y + 5, x + 2, y + 12, x + random(i * 5) * 4, y + 3 + random(i * 7) * 30);
      c.stroke();
    }
    barkCanvases.set(species, canvas);
  }
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.repeat.set(2, 2); texture.anisotropy = 4; return texture;
}
function trunk(builder: ForestGeometry, height: number, radius: number, lean: number) {
  const positions: number[] = [], uv: number[] = [], indices: number[] = [], sides = 9, rings = 9;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, width = radius * (1 - t * .82) * (1 + .65 * Math.exp(-t * 20));
    for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2, bark = 1 + Math.sin(a * 5 + r * .5) * .10; positions.push(Math.cos(a) * width * bark + lean * t * t, height * t, Math.sin(a) * width * bark + Math.sin(t * 4) * .007); uv.push(j / sides, t * 2); }
  }
  for (let r = 0; r < rings; r++) for (let j = 0; j < sides; j++) { const a = r * (sides + 1) + j, b = a + sides + 1; indices.push(a, b, a + 1, a + 1, b, b + 1); }
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals(); builder.append(geometry, new T.Matrix4()); geometry.dispose();
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + .35; builder.branch(new T.Vector3(Math.cos(a) * radius * 2.7, .008, Math.sin(a) * radius * 2.7), new T.Vector3(0, .06, 0), radius * .45, '#c1bd9f'); }
}

interface TreeModel { wood: T.BufferGeometry; leaves: T.BufferGeometry; radius: number }
function treeModel(species: Species, random: Random): TreeModel {
  const wood = new ForestGeometry(), leaves = new ForestGeometry();
  if (species === 'fir') {
    trunk(wood, .91, .014, .011);
    for (let tier = 0; tier < 8; tier++) {
      const y = .18 + tier * .084, reach = .18 * Math.pow(1 - tier / 9, .7);
      for (let arm = 0; arm < 7; arm++) {
        const a = arm * Math.PI * 2 / 7 + tier * .67, origin = new T.Vector3(.005, y, 0), tip = new T.Vector3(Math.cos(a) * reach, y + .035, Math.sin(a) * reach);
        wood.branch(origin, tip, .0038 * (1 - tier * .065), '#c8c4ab');
        for (let segment = 1; segment <= 8; segment++) for (const side of [-1, 1]) {
          const t = segment / 8, p = origin.clone().lerp(tip, t), flare = (1 - t * .55) * .025;
          p.x += Math.cos(a + side * .9) * flare; p.z += Math.sin(a + side * .9) * flare;
          leaves.leaf(p, .045 - t * .010, .011 - tier * .0004, new T.Euler(-.35 - tier * .04, a + side * .7, side * .22), ['#2d5541', '#426e50', '#56805c', '#345f46'][(segment + arm + tier) % 4]);
          if (segment % 2 === 0) leaves.leaf(p.clone().add(new T.Vector3(0, .012, 0)), .035, .007, new T.Euler(-.85, a, side * .4), '#668565');
        }
      }
    }
    for (let i = 0; i < 16; i++) leaves.leaf(new T.Vector3(.01, .83 + i * .004, 0), .025, .007, new T.Euler(i * .6, i * 2.4, -.5), '#567e59');
  } else {
    const birch = species === 'birch'; trunk(wood, birch ? .85 : .70, birch ? .011 : .023, birch ? -.032 : .019);
    const lobes = birch ? [[-.055, .53, .015, .09, .14, .08], [.055, .63, -.045, .09, .13, .085], [-.035, .74, .04, .085, .115, .075], [.015, .84, -.01, .065, .075, .065]] : [[-.10, .43, .015, .10, .115, .10], [.08, .46, -.055, .105, .13, .105], [-.03, .57, -.08, .11, .13, .10], [.09, .60, .065, .10, .12, .095], [-.06, .64, .06, .11, .11, .105], [.01, .73, -.005, .08, .085, .075]];
    const palette = birch ? ['#52764b', '#76935b', '#91a36a', '#638953'] : ['#2f5237', '#41633f', '#52764a', '#698653', '#385d3c'];
    lobes.forEach(([x, y, z, rx, ry, rz], lobe) => {
      const base = new T.Vector3(0, y * .67, 0), endpoint = new T.Vector3(x, y - ry * .25, z); wood.branch(base, endpoint, birch ? .004 : .008, '#dedac1');
      for (let twig = 0; twig < 3; twig++) { const a = twig * 2.1 + lobe; wood.branch(endpoint.clone().lerp(base, .16), endpoint.clone().add(new T.Vector3(Math.cos(a) * rx * .7, ry * .33, Math.sin(a) * rz * .7)), birch ? .0018 : .003, '#c3c4ab'); }
      const count = birch ? 122 : 144;
      for (let i = 0; i < count; i++) {
        const key = lobe * 1103 + i * 7 + (birch ? 725 : 143), a = random(key) * Math.PI * 2, polar = Math.acos(random(key + 13) * 2 - 1), radius = Math.cbrt(random(key + 29));
        const center = new T.Vector3(x + Math.sin(polar) * Math.cos(a) * rx * radius, y + Math.cos(polar) * ry * radius, z + Math.sin(polar) * Math.sin(a) * rz * radius);
        const tint = palette[Math.floor(random(key + 41) * palette.length)];
        leaves.leaf(center, (birch ? .028 : .041) + random(key + 47) * .012, (birch ? .017 : .024) + random(key + 59) * .008, new T.Euler((random(key + 61) - .5) * 1.9, random(key + 71) * Math.PI * 2, (random(key + 89) - .5) * 1.2), tint);
      }
    });
  }
  const foliage = leaves.finish(), positions = foliage.getAttribute('position'); let radius = 0;
  for (let i = 0; i < positions.count; i++) radius = Math.max(radius, Math.hypot(positions.getX(i), positions.getZ(i)));
  return { wood: wood.finish(), leaves: foliage, radius };
}
function foliageMaterial(time: { value: number }) {
  const material = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, side: T.DoubleSide, roughness: .92 });
  material.onBeforeCompile = shader => {
    shader.uniforms.forestTime = time; shader.vertexShader = 'uniform float forestTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 treeAnchor = vec2(0.0);
      #ifdef USE_INSTANCING
        treeAnchor = instanceMatrix[3].xz;
      #endif
      float canopy = smoothstep(.20, .88, position.y);
      transformed.x += sin(forestTime * .72 + treeAnchor.x * 3.0 + treeAnchor.y * 2.0) * .009 * canopy;
      transformed.z += sin(forestTime * .93 + treeAnchor.y * 4.0 + position.x * 6.0) * .006 * canopy;`);
  };
  material.customProgramCacheKey = () => 'catan-forest-breeze-v1'; return material;
}

function fernModel() {
  const foliage = new ForestGeometry();
  for (let frond = 0; frond < 7; frond++) {
    const angle = frond * Math.PI * 2 / 7, length = .065 + (frond % 3) * .012;
    for (let i = 1; i <= 8; i++) for (const side of [-1, 1]) {
      const t = i / 9, width = Math.sin(t * Math.PI) * .020, axis = new T.Vector3(Math.cos(angle) * t * length, Math.sin(t * Math.PI * .8) * .045, Math.sin(angle) * t * length);
      axis.x += Math.cos(angle + side * 1.0) * width * .45; axis.z += Math.sin(angle + side * 1.0) * width * .45;
      foliage.leaf(axis, width + .006, .006, new T.Euler(-.2, angle + side * .8, side * .1), i % 3 ? '#527d46' : '#819257');
    }
  }
  return foliage.finish();
}

function addForestDebris(parent: T.Group, seed: number, height: Height, random: Random) {
  const bark = new T.MeshStandardMaterial({ color: '#bab29a', map: barkTexture('oak', random), roughness: 1 });
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128; const c = canvas.getContext('2d')!; c.fillStyle = '#bd9b66'; c.fillRect(0, 0, 128, 128);
  for (let i = 1; i <= 10; i++) { c.strokeStyle = i % 3 ? '#735d3b80' : '#d4b989'; c.lineWidth = .9; c.beginPath(); c.ellipse(62, 65, i * 5.5, i * 5.8, .13, 0, Math.PI * 2); c.stroke(); }
  c.strokeStyle = '#5c4c31'; c.beginPath(); c.moveTo(62, 65); c.lineTo(70, 78); c.lineTo(67, 114); c.stroke(); const rings = new T.CanvasTexture(canvas); rings.colorSpace = T.SRGBColorSpace; const cut = new T.MeshStandardMaterial({ map: rings, roughness: 1 });
  const from = new T.Vector3(-.48, height(-.48, .38) + .024, .38), to = new T.Vector3(-.29, height(-.29, .54) + .032, .54), axis = to.clone().sub(from), direction = axis.clone().normalize();
  const log = new T.Mesh(new T.CylinderGeometry(.025, .031, axis.length(), 11), bark); log.position.copy(from).add(to).multiplyScalar(.5); log.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction); log.castShadow = log.receiveShadow = true; parent.add(log);
  for (const [p, side] of [[from, -1], [to, 1]] as const) { const end = new T.Mesh(new T.CircleGeometry(side === 1 ? .024 : .029, 18), cut); end.position.copy(p).addScaledVector(direction, side * .001); end.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), direction.clone().multiplyScalar(side)); parent.add(end); }
  const branch = new T.Mesh(new T.CylinderGeometry(.003, .008, .10, 6), bark); branch.position.copy(from).lerp(to, .45).add(new T.Vector3(.01, .035, -.028)); branch.rotation.set(.8, .5, -.6); branch.castShadow = true; parent.add(branch);
  const sx = .47, sz = -.34, sy = height(sx, sz), stump = new T.Mesh(new T.CylinderGeometry(.030, .046, .070, 10, 1, true), bark); stump.position.set(sx, sy + .035, sz); stump.castShadow = stump.receiveShadow = true; parent.add(stump);
  const cap = new T.Mesh(new T.CircleGeometry(.029, 18), cut); cap.rotation.x = -Math.PI / 2; cap.position.set(sx, sy + .071, sz); parent.add(cap);
  const fernGeometry = fernModel(), fernMaterial = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, side: T.DoubleSide, roughness: 1 });
  const ferns = new T.InstancedMesh(fernGeometry, fernMaterial, 18), stones = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: '#727a57', roughness: 1 }), 10), dummy = new T.Object3D();
  let planted = 0;
  for (let i = 0; planted < 18 && i < 500; i++) { const x = (random(i * 31 + seed) - .5) * 1.5, z = (random(i * 47 + seed) - .5) * 1.5; const edge = Math.max(Math.abs(x) / .8660254, (Math.abs(x) * .5 + Math.abs(z) * .8660254) / .8660254); if (edge > .79 || Math.hypot(x, z) < .43) continue; dummy.position.set(x, height(x, z) + .007, z); dummy.rotation.set(0, random(i * 17) * 7, 0); const scale = .65 + random(i * 11) * .6; dummy.scale.setScalar(scale); dummy.updateMatrix(); ferns.setMatrixAt(planted++, dummy.matrix); }
  ferns.count = planted; ferns.receiveShadow = true; parent.add(ferns);
  for (let i = 0; i < 10; i++) { const a = random(i * 67 + seed) * Math.PI * 2, r = .44 + random(i * 79 + seed) * .23, x = Math.cos(a) * r, z = Math.sin(a) * r; dummy.position.set(x, height(x, z) + .007, z); dummy.rotation.set(0, a, .2); dummy.scale.set(.025 + random(i) * .015, .015, .021); dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix); } stones.receiveShadow = true; parent.add(stones);
}

export function forest(parent: T.Group, seed: number, height: Height, random: Random) {
  const time = { value: 0 }, species: Species[] = ['oak', 'birch', 'fir'];
  const models = Object.fromEntries(species.map(s => [s, treeModel(s, random)])) as Record<Species, TreeModel>;
  const trees: { species: Species; x: number; z: number; scale: number; rotation: number }[] = [];
  for (let i = 0; i < 2400 && trees.length < 21; i++) {
    const type = trees.length % 7 === 0 || trees.length % 7 === 4 ? 'fir' : trees.length % 7 === 2 ? 'birch' : 'oak';
    const scale = .72 + random(seed * 59 + i) * .37, radius = models[type].radius * scale;
    const x = (random(seed * 113 + i * 9) - .5) * 1.52, z = (random(seed * 197 + i * 7) - .5) * 1.52;
    const edge = Math.max(Math.abs(x) / .8660254, (Math.abs(x) * .5 + Math.abs(z) * .8660254) / .8660254);
    if (edge + radius / .8660254 > .93 || Math.hypot(x, z) - radius < .32 || trees.some(tree => Math.hypot(tree.x - x, tree.z - z) < .125)) continue;
    trees.push({ species: type, x, z, scale, rotation: random(seed * 71 + i * 11) * Math.PI * 2 });
  }
  const dummy = new T.Object3D();
  for (const type of species) {
    const group = trees.filter(t => t.species === type), model = models[type];
    if (!group.length) { model.wood.dispose(); model.leaves.dispose(); continue; }
    const woodMaterial = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, map: barkTexture(type, random), roughness: 1 });
    const trunks = new T.InstancedMesh(model.wood, woodMaterial, group.length), leaves = new T.InstancedMesh(model.leaves, foliageMaterial(time), group.length);
    group.forEach((tree, i) => { dummy.position.set(tree.x, height(tree.x, tree.z), tree.z); dummy.scale.set(tree.scale, tree.scale * (.94 + random(i + seed) * .15), tree.scale); dummy.rotation.set(.015 * Math.sin(i), tree.rotation, .025 * Math.cos(i)); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix); leaves.setMatrixAt(i, dummy.matrix); leaves.setColorAt(i, new T.Color('#ffffff').lerp(new T.Color('#bac5a0'), random(i * 13 + seed) * .24)); });
    trunks.castShadow = trunks.receiveShadow = leaves.castShadow = leaves.receiveShadow = true; parent.add(trunks, leaves);
  }
  addForestDebris(parent, seed, height, random);
  parent.userData.updateForest = (elapsed: number) => { time.value = elapsed + seed * .43; };
}
