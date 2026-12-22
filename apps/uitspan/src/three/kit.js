// Building blocks for the scene: shared materials, small mesh helpers, and bake(), which merges a model
// into one or two vertex-coloured meshes so a whole town stays cheap to draw on a phone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const cache = new Map();
export const col = (c) => { if (!cache.has(c)) cache.set(c, new THREE.MeshStandardMaterial({ color: c })); return cache.get(c); };
const glowCache = new Map();
export const lamp = (c) => { if (!glowCache.has(c)) { const m = new THREE.MeshBasicMaterial({ color: c }); m.userData.glow = 1; glowCache.set(c, m); } return glowCache.get(c); };

export const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

export function ctex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const put = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, typeof m === 'number' ? col(m) : m); o.position.set(x, y, z); p.add(o); return o; };
export const bx = (p, w, h, d, m, x = 0, y = 0, z = 0) => put(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const cy = (p, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 10) => put(p, new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
export const sp = (p, r, m, x = 0, y = 0, z = 0, a = 10, b = 8) => put(p, new THREE.SphereGeometry(r, a, b), m, x, y, z);
export const cone = (p, r, h, m, x = 0, y = 0, z = 0, seg = 10) => put(p, new THREE.ConeGeometry(r, h, seg), m, x, y, z);
export const cap = (p, r, l, m, x = 0, y = 0, z = 0) => put(p, new THREE.CapsuleGeometry(r, l, 3, 8), m, x, y, z);
export const rock = (p, r, m, x = 0, y = 0, z = 0) => { const o = put(p, new THREE.DodecahedronGeometry(r, 0), m, x, y, z); o.rotation.set(x * 3, z * 2, r * 5); return o; };
export const torus = (p, R, r, m, x = 0, y = 0, z = 0, arc = Math.PI * 2) => put(p, new THREE.TorusGeometry(R, r, 6, 20, arc), m, x, y, z);
export const grp = (p, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };
export function rod(p, a, b, r, m, seg = 6) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), o = cy(p, r, r, L, m, 0, 0, 0, seg); o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o; }
// A pitched roof (or an A-frame) with its ridge along x. w is along the ridge.
export function gable(p, w, d, h, m, x = 0, y = 0, z = 0) {
  const a = w / 2, b = d / 2, V = [[-a, 0, b], [a, 0, b], [a, h, 0], [-a, h, 0], [a, 0, -b], [-a, 0, -b]];
  const F = [0, 1, 2, 0, 2, 3, 4, 5, 3, 4, 3, 2, 1, 4, 2, 5, 0, 3, 0, 5, 4, 0, 4, 1], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap((i) => V[i]), 3)); g.computeVertexNormals(); return put(p, g, m, x, y, z);
}

function merged(meshes, root) {
  if (!meshes.length) return null;
  const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  const parts = meshes.map((o) => {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), q = o.material.color, shade = o.material.userData.glow ? 1 : 0.95 + Math.random() * 0.1;
    for (let i = 0; i < n; i++) { c[i * 3] = q.r * shade; c[i * 3 + 1] = q.g * shade; c[i * 3 + 2] = q.b * shade; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  });
  return mergeGeometries(parts);
}
// Children flagged with userData.dyn stay separate so they can turn; everything else becomes one mesh.
export function bake(root) {
  root.updateMatrixWorld(true);
  const solid = [], glow = [], dyn = [];
  const walk = (o) => { for (const c of o.children) { if (c.userData.dyn) { dyn.push(c); continue; } if (c.isMesh) (c.material.userData.glow ? glow : solid).push(c); walk(c); } };
  walk(root);
  const v = new THREE.Vector3(), inv = root.matrixWorld.clone().invert();
  return { solid: merged(solid, root), glow: merged(glow, root), dyn: dyn.map((d) => ({ name: d.userData.dyn, pos: d.getWorldPosition(v).applyMatrix4(inv).toArray(), rot: d.rotation.clone(), t: bake(d) })) };
}
export function stamp(t) {
  const g = new THREE.Group(); g.userData.dyn = {};
  if (t.solid) { const m = new THREE.Mesh(t.solid, SOLID); m.castShadow = m.receiveShadow = true; g.add(m); }
  if (t.glow) g.add(new THREE.Mesh(t.glow, GLOW));
  for (const d of t.dyn) { const c = stamp(d.t); c.position.fromArray(d.pos); c.rotation.copy(d.rot); g.add(c); g.userData.dyn[d.name] = c; }
  return g;
}
