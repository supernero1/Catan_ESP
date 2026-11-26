import * as T from 'three';

interface WheatPart { geometry: T.BufferGeometry; material: T.MeshStandardMaterial }

/** Uno las partes de la espiga para reutilizar el modelo en todo el campo. */
class GeometryBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  add(geometry: T.BufferGeometry, matrix: T.Matrix4, color: string) {
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    const positions = source.getAttribute('position'), normals = source.getAttribute('normal');
    const normalMatrix = new T.Matrix3().getNormalMatrix(matrix), point = new T.Vector3(), normal = new T.Vector3(), tint = new T.Color(color);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(matrix); normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
      this.positions.push(point.x, point.y, point.z); this.normals.push(normal.x, normal.y, normal.z); this.colors.push(tint.r, tint.g, tint.b);
    }
    if (source !== geometry) source.dispose();
  }
  triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3, color: string) {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), tint = new T.Color(color);
    for (const point of [a, b, c]) { this.positions.push(point.x, point.y, point.z); this.normals.push(normal.x, normal.y, normal.z); this.colors.push(tint.r, tint.g, tint.b); }
  }
  build() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3)); geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3)); geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    return geometry;
  }
}
function transform(position: T.Vector3, scale: T.Vector3, rotation = new T.Euler()) {
  return new T.Matrix4().compose(position, new T.Quaternion().setFromEuler(rotation), scale);
}
function stalkX(y: number) { return .018 * Math.pow(y / .32, 2); }

function plantGeometry() {
  const straw = new GeometryBuilder(), ear = new GeometryBuilder(), leaves = new GeometryBuilder();
  const curve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(.001, .075, 0), new T.Vector3(.004, .15, .001), new T.Vector3(stalkX(.245), .245, .003)]);
  const stem = new T.TubeGeometry(curve, 6, .0024, 4, false); straw.add(stem, new T.Matrix4(), '#b59a57'); stem.dispose();
  const axis = new T.CylinderGeometry(.0009, .0015, .096, 4); straw.add(axis, transform(new T.Vector3(stalkX(.28), .28, .003), new T.Vector3(1, 1, 1), new T.Euler(0, 0, -.045)), '#d0b674'); axis.dispose();
  const grain = new T.SphereGeometry(1, 6, 4), hair = new T.CylinderGeometry(.00035, .0008, 1, 3);
  // Coloco seis pares de granos alternados a lo largo de la espiga.
  for (let tier = 0; tier < 6; tier++) for (const side of [-1, 1]) {
    const y = .241 + tier * .0116 + (side > 0 ? .003 : 0), taper = 1 - Math.abs(tier - 2.2) * .10;
    const position = new T.Vector3(stalkX(y) + side * .0076, y, .003 + (tier % 2 ? .002 : -.002));
    ear.add(grain, transform(position, new T.Vector3(.0083 * taper, .0145 * taper, .0062 * taper), new T.Euler(.10, side * .12, -side * .53)), tier % 3 === 0 ? '#d3aa50' : '#e7c16b');
    const start = position.clone().add(new T.Vector3(side * .0065, .009, 0)), end = start.clone().add(new T.Vector3(side * (.008 + tier * .001), .024 + tier * .003, .003));
    const matrix = new T.Matrix4().compose(start.clone().add(end).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), end.clone().sub(start).normalize()), new T.Vector3(1, start.distanceTo(end), 1));
    ear.add(hair, matrix, tier % 2 ? '#e9d49b' : '#cbb477');
  }
  ear.add(grain, transform(new T.Vector3(stalkX(.316), .316, .003), new T.Vector3(.004, .013, .004), new T.Euler(0, 0, -.1)), '#ead297'); grain.dispose(); hair.dispose();

  // Las hojas se curvan hacia fuera y se afinan en la punta.
  for (const [base, direction, length, color] of [[.075, -1, .075, '#9d9a57'], [.143, 1, .064, '#baac66'], [.19, -1, .042, '#c3b276']] as const) {
    const points: { left: T.Vector3; right: T.Vector3 }[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, width = Math.sin(Math.PI * t) * .0055;
      const center = new T.Vector3(stalkX(base) + direction * length * t, base + Math.sin(t * Math.PI * .85) * .024 - t * t * .013, Math.sin(t * 2) * .010);
      points.push({ left: center.clone().add(new T.Vector3(0, width * .22, -width)), right: center.clone().add(new T.Vector3(0, -width * .22, width)) });
    }
    for (let i = 0; i < 6; i++) { leaves.triangle(points[i].left, points[i].right, points[i + 1].left, color); leaves.triangle(points[i].right, points[i + 1].right, points[i + 1].left, color); }
  }
  return [straw.build(), ear.build(), leaves.build()];
}

function windMaterial(time: { value: number }, leaves: boolean) {
  const material = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 1, side: leaves ? T.DoubleSide : T.FrontSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.wheatTime = time;
    shader.vertexShader = 'uniform float wheatTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 fieldAnchor = vec2(0.0);
      #ifdef USE_INSTANCING
        fieldAnchor = instanceMatrix[3].xz;
      #endif
      float stalkHeight = clamp(position.y / .34, 0.0, 1.0);
      float breeze = sin(wheatTime * 1.05 + fieldAnchor.x * 3.2 + fieldAnchor.y * 1.8) * .65 + sin(wheatTime * 1.9 + fieldAnchor.y * 8.0) * .25;
      transformed.x += (breeze * .024 + .008) * stalkHeight * stalkHeight;
      transformed.z += sin(wheatTime * .85 + fieldAnchor.x * 5.0 - fieldAnchor.y * 2.0) * .010 * stalkHeight * stalkHeight;`);
  };
  material.customProgramCacheKey = () => 'catan-wheat-breeze-v1'; return material;
}

export function wheatField(parent: T.Group, seed: number, height: (x: number, z: number) => number, random: (seed: number) => number) {
  const time = { value: 0 }, parts: WheatPart[] = plantGeometry().map((geometry, i) => ({ geometry, material: windMaterial(time, i === 2) }));
  const plants: { x: number; z: number; height: number; rotation: number; color: string }[] = [];
  for (let row = -8; row <= 8; row++) for (let col = -9; col <= 9; col++) {
    const i = (row + 8) * 19 + col + 9;
    const x = row * .089 + Math.sin(col * .25 + seed) * .012 + (random(i + seed) - .5) * .018;
    const z = col * .084 + (random(i * 7 + seed) - .5) * .024;
    const edge = Math.max(Math.abs(x) / .8660254, (Math.abs(x) * .5 + Math.abs(z) * .8660254) / .8660254);
    if (edge > .82 || Math.hypot(x, z) < .31 || (x > .36 && z > .29) || random(seed * 71 + i) < .035) continue;
    plants.push({ x, z, height: .82 + random(i * 3 + seed) * .30 + Math.sin(x * 5 + z * 3) * .05, rotation: (random(i * 11 + seed) - .5) * .9 + seed * .31, color: ['#fff7df', '#f3dfb2', '#dfc993', '#fff1cb'][Math.floor(random(i * 13 + seed) * 4)] });
    // Añado un segundo tallo en algunas matas para que el campo no quede tan uniforme.
    if (random(i * 17 + seed) > .18) {
      const primary = plants[plants.length - 1], angle = random(i * 23 + seed) * Math.PI * 2;
      plants.push({ ...primary, x: x + Math.cos(angle) * .024, z: z + Math.sin(angle) * .024, height: primary.height * (.86 + random(i * 29 + seed) * .13), rotation: primary.rotation + 1.3 });
    }
  }
  const dummy = new T.Object3D();
  for (const part of parts) {
    const batch = new T.InstancedMesh(part.geometry, part.material, plants.length); batch.castShadow = false; batch.receiveShadow = true;
    plants.forEach((plant, i) => { dummy.position.set(plant.x, height(plant.x, plant.z), plant.z); dummy.scale.set(1, plant.height, 1); dummy.rotation.set((random(i + seed) - .5) * .06, plant.rotation, -.035 - random(i * 9) * .06); dummy.updateMatrix(); batch.setMatrixAt(i, dummy.matrix); batch.setColorAt(i, new T.Color(plant.color)); });
    batch.instanceMatrix.needsUpdate = true; parent.add(batch);
  }
  parent.userData.updateWheat = (elapsed: number) => { time.value = elapsed + seed * .37; };
}
