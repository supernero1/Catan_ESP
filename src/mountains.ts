import * as T from 'three';

const random = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const smooth = (a: number, b: number, n: number) => T.MathUtils.smoothstep(n, a, b);
function noise(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return T.MathUtils.lerp(T.MathUtils.lerp(random(i * 37 + j * 313 + seed), random((i + 1) * 37 + j * 313 + seed), u), T.MathUtils.lerp(random(i * 37 + (j + 1) * 313 + seed), random((i + 1) * 37 + (j + 1) * 313 + seed), u), v);
}
const hexRadius = (x: number, z: number) => Math.max(Math.abs(x) / .8660254, (Math.abs(x) * .5 + Math.abs(z) * .8660254) / .8660254);

/** Relieve irregular, con el centro y los bordes planos para el número y las construcciones. */
export function mountainHeight(x: number, z: number, seed: number): number {
  const center = smooth(.275, .375, Math.hypot(x, z)), edge = 1 - smooth(.77, .965, hexRadius(x, z));
  const broad = noise(x * 6 + 10, z * 6 + 10, seed);
  const wx = x + (noise(x * 5, z * 5, seed + 71) - .5) * .055;
  const wz = z + (noise(x * 5, z * 5, seed + 93) - .5) * .055;
  const peaks = [[-.39, -.30, 1.00, .52, .43], [.39, -.18, .84, .43, .54], [.16, .48, .68, .48, .37]];
  let relief = 0;
  for (let i = 0; i < peaks.length; i++) {
    const [px, pz, h, sx, sz] = peaks[i], dx = (wx - px - (random(seed + i * 29) - .5) * .05) / sx, dz = (wz - pz) / sz;
    const angle = Math.atan2(dz, dx), distance = Math.hypot(dx, dz);
    const ribs = 1 + Math.sin(angle * 5 + seed * .7 + i) * .14 + Math.sin(angle * 9 - distance * 2 + i) * .065;
    relief = Math.max(relief, h * Math.pow(Math.max(0, 1 - distance * ribs), 1.03));
  }
  const folds = 1 - Math.abs(noise(x * 21 + 10, z * 21 + 10, seed + 15) * 2 - 1);
  const grain = noise(x * 53, z * 53, seed + 33) - .5;
  return .19 + center * edge * Math.max(0, .045 + relief * (.91 + broad * .19) + broad * .045 + folds * .032 + grain * .012);
}

export function mountainMaterial(): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .98 });
  // Calculo el detalle sobre el relieve para que la textura no se estire en las paredes verticales.
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float snow; varying vec3 mountainPosition; varying float mountainSnow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nmountainPosition = position; mountainSnow = snow;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 mountainPosition; varying float mountainSnow;
      float rockHash(vec3 p) { return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      float rockNoise(vec3 p) {
        vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(rockHash(i),rockHash(i+vec3(1,0,0)),f.x),mix(rockHash(i+vec3(0,1,0)),rockHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(rockHash(i+vec3(0,0,1)),rockHash(i+vec3(1,0,1)),f.x),mix(rockHash(i+vec3(0,1,1)),rockHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 rp = mountainPosition;
        float coarse = rockNoise(rp * 32.0), fine = rockNoise(rp * 165.0);
        float layer = sin((rp.y + rp.x * .21 + rp.z * .12 + coarse * .017) * 215.0);
        float seam = smoothstep(.83, .98, abs(layer));
        float rockDetail = .81 + coarse * .24 + fine * .12 - seam * .13;
        diffuseColor.rgb *= mix(rockDetail, .94 + fine * .08, mountainSnow);
      `);
  };
  mat.customProgramCacheKey = () => 'eroded-mountains-v1';
  return mat;
}

export function mountainGround(seed: number, mat: T.Material): T.Mesh {
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], snows: number[] = [], indices: number[] = [];
  const rock = new T.Color('#505e64'), warm = new T.Color('#8e8a7d'), pale = new T.Color('#dce6ea'), white = new T.Color('#fbfbf0');
  const vertex = (x: number, z: number) => {
    const y = mountainHeight(x, z, seed), e = .006;
    const dx = (mountainHeight(x + e, z, seed) - mountainHeight(x - e, z, seed)) / (e * 2);
    const dz = (mountainHeight(x, z + e, seed) - mountainHeight(x, z - e, seed)) / (e * 2);
    const normal = new T.Vector3(-dx, 1, -dz).normalize();
    const n = noise(x * 19 + 10, z * 19 + 10, seed + 87), patch = noise(x * 38, z * 38, seed + 34);
    // Dejo menos nieve en las paredes empinadas y más en las zonas donde puede acumularse.
    const snowline = .67 + n * .13 + Math.max(0, dx + dz) * .025;
    const altitude = smooth(snowline - .045, snowline + .12, y);
    const retention = smooth(.23, .53, normal.y + (n - .5) * .23);
    const snow = altitude * retention * smooth(.20, .56, patch + altitude * .36);
    const color = rock.clone().lerp(warm, .15 + n * .55).multiplyScalar(.83 + patch * .28);
    color.lerp(pale.clone().lerp(white, normal.y), snow);
    positions.push(x, y, z); normals.push(normal.x, normal.y, normal.z); colors.push(color.r, color.g, color.b); snows.push(snow);
  };
  const subdivisions = 48;
  for (let sector = 0; sector < 6; sector++) {
    const a = (30 + sector * 60) * Math.PI / 180, b = a + Math.PI / 3, rows: number[][] = [];
    for (let i = 0; i <= subdivisions; i++) {
      rows[i] = [];
      for (let j = 0; i + j <= subdivisions; j++) {
        rows[i][j] = positions.length / 3;
        vertex(.974 * (Math.cos(a) * i + Math.cos(b) * j) / subdivisions, .974 * (Math.sin(a) * i + Math.sin(b) * j) / subdivisions);
      }
    }
    for (let i = 0; i < subdivisions; i++) for (let j = 0; i + j < subdivisions; j++) {
      indices.push(rows[i][j], rows[i][j + 1], rows[i + 1][j]);
      if (i + j < subdivisions - 1) indices.push(rows[i + 1][j], rows[i][j + 1], rows[i + 1][j + 1]);
    }
  }
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3)); geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); geometry.setAttribute('snow', new T.Float32BufferAttribute(snows, 1)); geometry.setIndex(indices);
  const object = new T.Mesh(geometry, mat); object.castShadow = object.receiveShadow = true; return object;
}

function mesh(parent: T.Object3D, geometry: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
  const object = new T.Mesh(geometry, mat); object.position.set(x, y, z); object.castShadow = object.receiveShadow = true; parent.add(object); return object;
}
const material = (color: string, metalness = 0) => new T.MeshStandardMaterial({ color, roughness: metalness ? .6 : .97, metalness });

export function mountainDetails(parent: T.Group, seed: number) {
  const height = (x: number, z: number) => mountainHeight(x, z, seed);
  const stones: { x: number; z: number; i: number }[] = [];
  for (let i = 0; i < 850 && stones.length < 160; i++) {
    const x = (random(seed * 113 + i * 9) - .5) * 1.65, z = (random(seed * 197 + i * 7) - .5) * 1.65;
    if (hexRadius(x, z) > .83 || Math.hypot(x, z) < .34 || height(x, z) > .56) continue;
    // Dejo libre la entrada de la mina.
    if (x > -.66 && x < -.32 && z > .40) continue;
    stones.push({ x, z, i });
  }
  const geo = new T.DodecahedronGeometry(1, 0), mat = material('#ffffff'), scatter = new T.InstancedMesh(geo, mat, stones.length), dummy = new T.Object3D();
  stones.forEach(({ x, z, i }, k) => {
    const size = .009 + Math.pow(random(seed + i * 5), 3) * .048;
    dummy.position.set(x, height(x, z) + size * .21, z); dummy.scale.set(size * 1.3, size * .65, size); dummy.rotation.set(random(i) * 2, random(i * 3) * 6, random(i * 7)); dummy.updateMatrix(); scatter.setMatrixAt(k, dummy.matrix);
    scatter.setColorAt(k, new T.Color(['#777b73', '#a09b88', '#565f60', '#b4b0a1'][i % 4]));
  });
  scatter.castShadow = scatter.receiveShadow = true; parent.add(scatter);

  const mine = new T.Group(); mine.position.set(-.49, height(-.49, .43), .43); mine.rotation.y = -.16; parent.add(mine);
  const timber = material('#756047'), endgrain = material('#b49769'), iron = material('#525a58', .55), dark = material('#192321');
  // La roca detrás de la entrada ayuda a integrar la mina en la ladera.
  const portal = mesh(mine, new T.SphereGeometry(1, 12, 9), material('#777b71'), 0, .07, -.035); portal.scale.set(.15, .16, .085);
  mesh(mine, new T.BoxGeometry(.15, .15, .012), dark, 0, .075, .047);
  for (const x of [-.086, .086]) {
    mesh(mine, new T.BoxGeometry(.031, .19, .052), timber, x, .095, .059);
    mesh(mine, new T.BoxGeometry(.036, .014, .057), iron, x, .04, .060);
    mesh(mine, new T.BoxGeometry(.036, .014, .057), iron, x, .15, .060);
  }
  mesh(mine, new T.BoxGeometry(.225, .038, .066), timber, 0, .18, .06);
  for (const x of [-.086, .086]) mesh(mine, new T.CircleGeometry(.009, 8), endgrain, x, .181, .094);
  for (let j = 0; j < 7; j++) mesh(mine, new T.BoxGeometry(.14, .012, .022), timber, 0, .009, .09 + j * .033);
  for (const x of [-.045, .045]) mesh(mine, new T.BoxGeometry(.010, .012, .25), iron, x, .021, .18);
  const cart = new T.Group(); cart.position.set(0, .031, .22); mine.add(cart);
  mesh(cart, new T.BoxGeometry(.103, .016, .105), iron, 0, .026, 0);
  for (const x of [-.052, .052]) mesh(cart, new T.BoxGeometry(.012, .06, .11), timber, x, .057, 0);
  for (const z of [-.053, .053]) mesh(cart, new T.BoxGeometry(.10, .06, .012), timber, 0, .057, z);
  for (const x of [-.055, .055]) for (const z of [-.035, .035]) mesh(cart, new T.CylinderGeometry(.021, .021, .014, 10), iron, x, .012, z).rotation.z = Math.PI / 2;
  const ore = material('#525e61', .2);
  for (let i = 0; i < 8; i++) mesh(cart, new T.DodecahedronGeometry(.024, 0), ore, (random(i + seed) - .5) * .07, .079 + random(i * 3) * .015, (random(i * 7) - .5) * .07);
}
