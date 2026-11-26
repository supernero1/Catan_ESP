import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Board as BoardData, BuildKind, COLORS } from '../shared/types';
import { FloatingBoat, SEA, TERRAIN_NAMES, ground, harbor, material, mesh, ocean, populateTerrain, road, settlement, terrainMaterials } from './scenery';

export type BoardMode = '2d' | '3d';
interface Props {
  board: BoardData; robber: number; mode: BoardMode; rotate: boolean; reset: number;
  selection: BuildKind | 'robber' | null; legal: number[]; onSelect: (id: number) => void;
  activeColor?: string; decorative?: boolean;
}
function numberToken(parent: T.Object3D, value: number, keepVisible = false) {
  mesh(parent, new T.CylinderGeometry(.255, .268, .06, 40), material('#c1ab7f'), 0, .245, 0);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 192;
  const c = canvas.getContext('2d')!; c.fillStyle = '#f5ead1'; c.fillRect(0, 0, 192, 192);
  c.strokeStyle = '#d8c7a3'; c.lineWidth = 3; c.beginPath(); c.arc(96, 96, 89, 0, Math.PI * 2); c.stroke();
  c.fillStyle = [6, 8].includes(value) ? '#a33f2d' : '#343d33'; c.font = 'bold 89px Georgia'; c.textAlign = 'center'; c.fillText(String(value), 96, 112);
  const count = 6 - Math.abs(7 - value); for (let i = 0; i < count; i++) { c.beginPath(); c.arc(96 + (i - (count - 1) / 2) * 15, 144, 4.8, 0, Math.PI * 2); c.fill(); }
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const face = mesh(parent, new T.CircleGeometry(.25, 40), new T.MeshBasicMaterial({ map: tex, toneMapped: false, depthTest: !keepVisible }), 0, .278, 0); face.rotation.x = -Math.PI / 2;
  if (keepVisible) face.renderOrder = 3;
}
function robberPiece(parent: T.Object3D, x: number, z: number) {
  const g = new T.Group(); g.position.set(x, .25, z); parent.add(g);
  mesh(g, new T.CylinderGeometry(.10, .16, .35, 12), material('#2f403d'), 0, .175, 0);
  mesh(g, new T.SphereGeometry(.088, 12, 10), material('#d4b58d'), 0, .42, 0);
  const hood = mesh(g, new T.SphereGeometry(.103, 12, 10, 0, Math.PI * 2, 0, Math.PI * .73), material('#2f403d'), 0, .44, 0); hood.rotation.x = -.2;
  mesh(g, new T.BoxGeometry(.16, .025, .095), material('#b19b64'), 0, .22, .06);
}
function dispose(root: T.Object3D) {
  const geometry = new Set<T.BufferGeometry>(), materials = new Set<T.Material>(), textures = new Set<T.Texture>();
  root.traverse(object => { const m = object as T.Mesh; if (m.geometry) geometry.add(m.geometry); if (m.material) for (const mat of Array.isArray(m.material) ? m.material : [m.material]) { materials.add(mat); const textured = mat as T.MeshStandardMaterial; for (const texture of [textured.map, textured.bumpMap, textured.normalMap, textured.alphaMap, textured.roughnessMap]) if (texture) textures.add(texture); } if (object instanceof T.InstancedMesh) object.dispose(); });
  geometry.forEach(g => g.dispose()); textures.forEach(t => t.dispose()); materials.forEach(m => m.dispose());
}
export default function Board(props: Props) {
  const host = useRef<HTMLDivElement>(null), latest = useRef(props); latest.current = props;
  const api = useRef<{ rebuild: (p: Props) => void; view: (p: Props) => void; dispose: () => void } | null>(null);
  const [error, setError] = useState(false), [tooltip, setTooltip] = useState('');
  const signature = JSON.stringify([props.board, props.robber, props.selection, props.legal, props.activeColor]);
  useEffect(() => {
    const el = host.current!; let renderer: T.WebGLRenderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { setError(true); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.10; renderer.setClearColor(SEA);
    renderer.domElement.setAttribute('aria-label', 'Tablero 3D con bosques, montañas, cultivos, praderas, arcilla y desierto. Arrastra para girar.'); renderer.domElement.setAttribute('role', 'img'); el.appendChild(renderer.domElement);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(35, 1, .1, 120); const normalView = new T.Vector3(8.5, 11.5, 13); camera.position.copy(normalView);
    const controls = new OrbitControls(camera, renderer.domElement); controls.target.set(0, .10, 0); controls.enableDamping = true; controls.dampingFactor = .085; controls.minDistance = 8; controls.maxDistance = 28; controls.maxPolarAngle = Math.PI / 2.5; controls.enablePan = false; controls.autoRotateSpeed = .45;
    scene.add(new T.HemisphereLight('#fff4d8', '#3f6669', 1.55)); const sun = new T.DirectionalLight('#fff4d7', 2.8); sun.position.set(-6, 14, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .1, far: 35 }); sun.shadow.normalBias = .023; sun.shadow.bias = -.0002; scene.add(sun);
    const water = ocean(latest.current.board); scene.add(water.object);
    let island = new T.Group(), pieces = new T.Group(); scene.add(island, pieces);
    let targets: T.Object3D[] = [], terrainTargets: T.Object3D[] = [], boats: FloatingBoat[] = [], landscapeKey = '';
    let landscapeAnimations: ((elapsed: number) => void)[] = [];
    const ray = new T.Raycaster(), pointer = new T.Vector2(); let down = { x: 0, y: 0 }, tick = 0, target: T.Vector3 | null = null, lastMode = '3d', lastReset = 0;
    const rebuild = (p: Props) => {
      // El terreno no cambia durante la partida; solo actualizo las fichas y los movimientos válidos.
      const key = JSON.stringify([p.board.tiles, p.board.edges.map(e => e.port)]);
      if (key !== landscapeKey) {
        landscapeKey = key; scene.remove(island); dispose(island); island = new T.Group(); scene.add(island); terrainTargets = []; boats = []; landscapeAnimations = [];
        const surfaces = terrainMaterials();
        for (const tile of p.board.tiles) {
          const group = new T.Group(); group.position.set(tile.x, 0, tile.z); island.add(group);
          mesh(group, new T.CylinderGeometry(1.005, .985, .27, 6), material('#a79a7b'), 0, .015, 0);
          mesh(group, new T.CylinderGeometry(1.035, 1.01, .06, 6), material('#cbb889'), 0, -.10, 0);
          const terrain = ground(tile.terrain, tile.id + 10, surfaces[tile.terrain]); group.add(terrain);
          terrain.userData = { hover: `${TERRAIN_NAMES[tile.terrain]}${tile.number ? ` · ${tile.number}` : ''}`, kind: 'tile', id: tile.id }; terrainTargets.push(terrain);
          populateTerrain(group, tile.terrain, tile.id + 10);
          if (typeof group.userData.updateWheat === 'function') landscapeAnimations.push(group.userData.updateWheat);
          if (typeof group.userData.updateForest === 'function') landscapeAnimations.push(group.userData.updateForest);
          if (typeof group.userData.updateMeadow === 'function') landscapeAnimations.push(group.userData.updateMeadow);
          if (tile.number) numberToken(group, tile.number, tile.terrain === 'wood' || tile.terrain === 'ore');
        }
        for (const edge of p.board.edges) {
          const a = p.board.vertices[edge.a], b = p.board.vertices[edge.b], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
          const path = mesh(island, new T.BoxGeometry(.083, .028, .92), material('#9e967c'), x, .197, z); path.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
          if (edge.port) { const length = Math.hypot(x, z); boats.push(harbor(island, edge.port, x + x / length * .20, z + z / length * .20, boats.length)); }
        }
        for (const v of p.board.vertices) mesh(island, new T.CylinderGeometry(.10, .11, .025, 14), material('#a59b80'), v.x, .207, v.z);
        for (const type of Object.keys(surfaces) as (keyof typeof surfaces)[]) if (!p.board.tiles.some(t => t.terrain === type)) { surfaces[type].map?.dispose(); surfaces[type].dispose(); }
      }
      scene.remove(pieces); dispose(pieces); pieces = new T.Group(); scene.add(pieces); targets = [...terrainTargets];
      for (const terrain of terrainTargets) terrain.userData.kind = p.selection === 'robber' && terrain.userData.id !== p.robber ? 'select' : 'tile';
      for (const tile of p.board.tiles) {
        if (tile.id === p.robber) robberPiece(pieces, tile.x + .15, tile.z + .17);
        if (p.selection === 'robber' && tile.id !== p.robber) { const points = Array.from({ length: 7 }, (_, i) => { const a = (30 + i * 60) * Math.PI / 180; return new T.Vector3(tile.x + Math.cos(a) * .94, .215, tile.z + Math.sin(a) * .94); }); pieces.add(new T.Line(new T.BufferGeometry().setFromPoints(points), new T.LineBasicMaterial({ color: '#ffdb81', linewidth: 2, depthTest: false }))); }
      }
      for (const edge of p.board.edges) {
        const a = p.board.vertices[edge.a], b = p.board.vertices[edge.b], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, angle = Math.atan2(b.x - a.x, b.z - a.z);
        const selected = p.selection === 'road' && p.legal.includes(edge.id);
        if (edge.owner !== null || selected) { const piece = road(pieces, edge.owner !== null ? COLORS[edge.owner] : p.activeColor || '#ffe6a1', x, z, angle, selected); if (selected) { piece.userData = { kind: 'select', id: edge.id }; targets.push(piece); } }
      }
      for (const v of p.board.vertices) {
        if (v.owner !== null) settlement(pieces, COLORS[v.owner], v.level, v.x, v.z);
        if ((p.selection === 'settlement' || p.selection === 'city') && p.legal.includes(v.id)) {
          const y = v.owner === null ? .26 : .94;
          const marker = mesh(pieces, new T.CylinderGeometry(.15, .16, .055, 24), material(p.activeColor || '#f6d58d', { emissive: p.activeColor || '#f6d58d', emissiveIntensity: .35 }), v.x, y, v.z); marker.userData = { kind: 'select', id: v.id }; targets.push(marker);
          mesh(pieces, new T.TorusGeometry(.205, .014, 5, 24), new T.MeshBasicMaterial({ color: '#fff1c5', toneMapped: false }), v.x, y + .015, v.z).rotation.x = Math.PI / 2;
        }
      }
      scene.updateMatrixWorld(true); renderer.shadowMap.needsUpdate = true;
    };
    const view = (p: Props) => { controls.autoRotate = p.rotate; controls.enableRotate = p.mode === '3d'; if (lastMode !== p.mode || lastReset !== p.reset) { lastMode = p.mode; lastReset = p.reset; target = p.mode === '2d' ? new T.Vector3(0, 20 * Math.max(1, 1.25 / camera.aspect), .001) : normalView.clone(); controls.maxPolarAngle = p.mode === '2d' ? .001 : Math.PI / 2.5; } };
    const hit = (e: PointerEvent) => { const bounds = el.getBoundingClientRect(); pointer.set((e.clientX - bounds.left) / bounds.width * 2 - 1, -(e.clientY - bounds.top) / bounds.height * 2 + 1); ray.setFromCamera(pointer, camera); const hits = ray.intersectObjects(targets, false); return hits.find(h => h.object.userData.kind === 'select')?.object || hits[0]?.object; };
    const move = (e: PointerEvent) => { const object = hit(e); renderer.domElement.style.cursor = object?.userData.kind === 'select' ? 'pointer' : 'grab'; setTooltip(object?.userData.hover || ''); };
    const press = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const release = (e: PointerEvent) => { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) return; const object = hit(e); if (object?.userData.kind === 'select') latest.current.onSelect(object.userData.id); };
    renderer.domElement.addEventListener('pointermove', move); renderer.domElement.addEventListener('pointerdown', press); renderer.domElement.addEventListener('pointerup', release);
    let fit = 1, firstSize = true; const resize = new ResizeObserver(() => { if (!el.clientWidth || !el.clientHeight) return; camera.aspect = el.clientWidth / el.clientHeight; const nextFit = Math.max(1, 1.25 / camera.aspect); normalView.set(8.5, 11.5, 13).multiplyScalar(nextFit); if (firstSize) { camera.position.copy(lastMode === '2d' ? new T.Vector3(0, 20 * nextFit, .001) : normalView); firstSize = false; } else { camera.position.multiplyScalar(nextFit / fit); } fit = nextFit; controls.maxDistance = Math.max(28, normalView.length() * 1.4); camera.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight); }); resize.observe(el);
    const clock = new T.Clock(), reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches; let time = 0;
    const draw = () => { tick = requestAnimationFrame(draw); const dt = Math.min(clock.getDelta(), .1); if (document.hidden) return; time += dt; if (target) { camera.position.lerp(target, .10); if (camera.position.distanceTo(target) < .02) { camera.position.copy(target); target = null; } } controls.update(dt); if (!reduceMotion) { water.update(time); for (const animate of landscapeAnimations) animate(time); for (const b of boats) { b.group.position.y = b.y + Math.sin(time * .9 + b.phase) * .016; b.group.rotation.z = Math.sin(time * .65 + b.phase) * .018; } } renderer.render(scene, camera); };
    rebuild(latest.current); view(latest.current); draw();
    api.current = { rebuild, view, dispose: () => { cancelAnimationFrame(tick); resize.disconnect(); controls.dispose(); dispose(scene); renderer.dispose(); renderer.domElement.remove(); } };
    return () => { api.current?.dispose(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.rebuild(props); }, [signature]);
  useEffect(() => { api.current?.view(props); }, [props.mode, props.rotate, props.reset]);
  return <div className={`board ${props.decorative ? 'decorative-board' : ''}`} ref={host}>{tooltip && <div className="terrain-tooltip">{tooltip}</div>}{error && <div className="webgl-error">Activa la aceleración por hardware de tu navegador y recarga para ver el tablero.</div>}</div>;
}
