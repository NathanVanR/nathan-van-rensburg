// The valley: terrain that dries out in winter, the river, trees, reeds, rocks, grass and far mountains.
import * as THREE from 'three';
import { heightAt, riverX, RIVER_HALF, FORDS, WATER_Y, NODES, mulberry32, N, CS, X0 } from '../engine/map.js';
import { ctex, rnd, bake, bx, cy, sp, rock, cap, SOLID } from './kit.js';

export const uDry = { value: 0 }, uTime = { value: 0 };
const C = (h) => new THREE.Color(h);

function axis() { const a = []; for (let v = 0; v <= 70; v += 1.25) a.push(v); let st = 1.6, v = a[a.length - 1]; while (v < 460) { st *= 1.17; v += st; a.push(v); } return [...a.slice(1).reverse().map((q) => -q), ...a]; }
export function makeTerrain() {
  const A = axis(), n = A.length, pos = new Float32Array(n * n * 3), wet = new Float32Array(n * n * 3), dry = new Float32Array(n * n * 3), R = mulberry32(4);
  const g1 = C(0x6f9440), g2 = C(0x86a34a), g3 = C(0x587f38), d1 = C(0xc2a55c), d2 = C(0xb39250), d3 = C(0x9f8a4a), mud = C(0x8a6a45), sand = C(0xb89a6a), stone = C(0x8c8474), c = new THREE.Color(), e = new THREE.Color();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = A[i], z = A[j], k = (j * n + i) * 3, h = heightAt(x, z); pos.set([x, h, z], k);
    const p = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.cos(z * 0.09 + Math.sin(x * 0.05) * 2), q = R();
    c.copy(g1).lerp(g2, p).lerp(g3, q * 0.35); e.copy(d1).lerp(d2, p).lerp(d3, q * 0.35);
    const r = Math.abs(x - riverX(z)), b = THREE.MathUtils.smoothstep(r, RIVER_HALF - 1, RIVER_HALF + 2.4);
    const bank = r < RIVER_HALF ? mud : sand; c.lerp(bank, (1 - b) * 0.9); e.lerp(bank, (1 - b) * 0.9);
    const rocky = THREE.MathUtils.smoothstep(h, 6, 13) * 0.7; c.lerp(stone, rocky); e.lerp(stone, rocky);
    if (FORDS.some((f) => Math.abs(z - f) < 2.6) && r < 12) { c.lerp(sand, 0.6); e.lerp(sand, 0.6); }
    const camp = 1 - THREE.MathUtils.smoothstep(Math.hypot(x, z - 7), 5, 12); c.lerp(mud, camp * 0.55); e.lerp(mud, camp * 0.55);
    wet.set([c.r, c.g, c.b], k); dry.set([e.r, e.g, e.b], k);
  }
  const idx = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(wet, 3)); geo.setAttribute('aDry', new THREE.BufferAttribute(dry, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const detail = ctex(256, 256, (x, w, h) => { x.fillStyle = '#909090'; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 95 + rnd(110) | 0; x.strokeStyle = `rgba(${v},${v},${v},.7)`; const a = rnd(w), b = rnd(h); x.beginPath(); x.moveTo(a, b); x.lineTo(a + rnd(-2, 2), b - rnd(2, 6)); x.stroke(); } }, false);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = (s) => { s.uniforms.uDry = uDry; s.uniforms.uDetail = { value: detail };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aDry;uniform float uDry;varying vec2 vW;').replace('#include <color_vertex>', 'vColor=mix(color,aDry,uDry);vW=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDetail;varying vec2 vW;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=.55+.8*texture2D(uDetail,vW*.16).g;'); };
  const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true; return mesh;
}

export function makeRiver() {
  const pos = [], uv = [], idx = []; let k = 0;
  for (let z = -180; z <= 180; z += 2) { const x = riverX(z); for (const s of [-1, 1]) { pos.push(x + s * (RIVER_HALF + 2.2), WATER_Y, z); uv.push(s * 0.5 + 0.5, z * 0.08); } if (k) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } k++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const t = ctex(256, 256, (x, w, h) => { x.fillStyle = '#5b8f97'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(${rnd() < 0.6 ? '205,232,230' : '48,92,104'},${rnd(0.08, 0.3)})`; x.lineWidth = rnd(1, 2.5); const a = rnd(w), b = rnd(h), L = rnd(8, 34); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + rnd(-5, 5), b + L / 2, a + rnd(-3, 3), b + L); x.stroke(); } });
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: 0.88, roughness: 0.25, metalness: 0.05 })); m.receiveShadow = true; m.userData.tick = (dt) => { t.offset.y -= dt * 0.12; }; return m;
}

export function makeMountains() {
  const g = new THREE.Group();
  for (const [R0, H, c, seed] of [[430, 62, 0x7b7f86, 1], [380, 36, 0x7d8560, 5]]) {
    const n = 160, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, w = Math.sin(a * 5 + seed) + 0.6 * Math.sin(a * 11 + seed * 2) + 0.35 * Math.sin(a * 23 + seed * 3); const h = H * (0.35 + 0.65 * Math.max(0, Math.min(1, 0.45 + w * 0.6))); // flat tops, like the berg
      const x = Math.cos(a), z = Math.sin(a); pos.push(x * (R0 - 60), -4, z * (R0 - 60), x * (R0 - 14), h * 0.62, z * (R0 - 14), x * R0, h, z * R0, x * (R0 + 60), h, z * (R0 + 60)); if (i) for (let q = 0; q < 3; q++) { const b = (i - 1) * 4 + q; idx.push(b, b + 4, b + 1, b + 1, b + 4, b + 5); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); const f = geo.toNonIndexed(); f.computeVertexNormals(); g.add(new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide })));
  }
  return g;
}

function treeGeo(kind) {
  const g = new THREE.Group();
  if (kind === 0) { // sweet thorn: bent trunk, flat crown
    cy(g, 0.1, 0.17, 1.7, 0x5d4630, 0, 0.85, 0, 6).rotation.z = 0.08; for (const [x, z] of [[-0.6, 0.2], [0.6, -0.1], [0.1, 0.6]]) { const o = cy(g, 0.05, 0.08, 1.1, 0x5d4630, x * 0.5, 2, z * 0.5, 5); o.rotation.set(z * 0.8, 0, -x * 0.8); }
    for (const [x, y, z, r, c] of [[0, 2.65, 0, 1.45, 0x6b8436], [-1, 2.45, 0.3, 0.95, 0x5e7830], [0.95, 2.5, -0.3, 1, 0x789040], [0.15, 2.4, 0.95, 0.85, 0x67803a]]) sp(g, r, c, x, y, z, 9, 6).scale.y = 0.36;
  } else { cy(g, 0.13, 0.2, 1.3, 0x4f3b28, 0, 0.65, 0, 6); for (const [x, y, z, r, c] of [[0, 2.3, 0, 1.15, 0x587238], [-0.6, 1.8, 0.35, 0.8, 0x4b6331], [0.6, 1.95, -0.25, 0.85, 0x657f40], [0.1, 3, 0.1, 0.75, 0x718a48]]) { const m = sp(g, r, c, x, y, z, 8, 6); m.rotation.y = x; } }
  return bake(g).solid;
}
function reedGeo() { const g = new THREE.Group(); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = Math.sqrt(i / 16) * 0.75, h = 1.1 + (i % 4) * 0.22, o = cy(g, 0.015, 0.04, h, i % 3 ? 0x9a9a4c : 0x7f8f40, Math.cos(a) * r, h / 2, Math.sin(a) * r, 4); o.rotation.set(Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14); if (i % 3 === 0) cap(g, 0.045, 0.16, 0x7a5530, Math.cos(a) * r * 1.1, h, Math.sin(a) * r * 1.1); } return bake(g).solid; }
function rockGeo(c1, c2, flat) { const g = new THREE.Group(); [[0, 0.4, 0, 0.85], [0.75, 0.25, 0.3, 0.55], [-0.65, 0.25, 0.4, 0.6], [0.1, 0.2, -0.8, 0.5], [-0.3, 0.85, -0.1, 0.42]].forEach(([x, y, z, r], i) => rock(g, r, i % 2 ? c1 : c2, x, y * flat, z).scale.y = flat); return bake(g).solid; }

export function makeNodes(scene) {
  const parts = {}, mk = (key, geo, list) => { const im = new THREE.InstancedMesh(geo, SOLID, list.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); parts[key] = { im, list }; };
  const trees = NODES.filter((n) => n.type === 'tree'), dense = (n) => trees.filter((o) => Math.hypot(o.x - n.x, o.z - n.z) < 7).length > 5;
  const kloof = new Set(trees.filter(dense).map((n) => n.id));
  mk('thorn', treeGeo(0), trees.filter((n) => !kloof.has(n.id))); mk('kloof', treeGeo(1), trees.filter((n) => kloof.has(n.id)));
  mk('reeds', reedGeo(), NODES.filter((n) => n.type === 'reeds')); mk('stone', rockGeo(0x9a948b, 0x858078, 0.9), NODES.filter((n) => n.type === 'stone')); mk('clay', rockGeo(0xb0653f, 0x9c5535, 0.45), NODES.filter((n) => n.type === 'clay')); mk('coal', rockGeo(0x242326, 0x353235, 0.55), NODES.filter((n) => n.type === 'coal'));
  const sg = new THREE.Group(); cy(sg, 0.17, 0.22, 0.3, 0x7a5c3c, 0, 0.14, 0, 7); const stumps = new THREE.InstancedMesh(bake(sg).solid, SOLID, trees.length); stumps.frustumCulled = false; scene.add(stumps);
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), falling = new Map(); let last = null;
  const set = (im, i, n, k, tilt = 0) => { E.set(tilt, n.id * 1.7, 0, 'YXZ'); M.compose(P.set(n.x, heightAt(n.x, n.z) - 0.05, n.z), Q.setFromEuler(E), S.setScalar(Math.max(0.0001, k))); im.setMatrixAt(i, M); };
  function sync(amts, dt) {
    let dirty = !last; if (last) for (let i = 0; i < amts.length; i++) if (Math.abs(amts[i] - last[i]) > 0.8) { if (NODES[i].type === 'tree' && last[i] >= 1 && amts[i] < 1) falling.set(i, 0); dirty = true; }
    if (!dirty && !falling.size) return; if (dirty) last = amts.slice();
    for (const [id, t] of falling) { if (t >= 1) falling.delete(id); else falling.set(id, Math.min(1, t + dt * 0.8)); }
    for (const key of Object.keys(parts)) { const { im, list } = parts[key], tree = key === 'thorn' || key === 'kloof'; list.forEach((n, i) => { const f = falling.get(n.id), full = amts[n.id] / n.amt; if (f !== undefined) set(im, i, n, n.s * (f > 0.85 ? (1 - f) / 0.15 : 1), f * f * 1.5); else set(im, i, n, tree ? (amts[n.id] >= 1 ? n.s : 0) : key === 'reeds' ? n.s * (amts[n.id] < 0.5 ? 0 : 0.45 + 0.55 * full) : amts[n.id] < 1 ? 0 : n.s * (0.55 + 0.45 * full)); }); im.instanceMatrix.needsUpdate = true; }
    trees.forEach((n, i) => set(stumps, i, n, amts[n.id] < 1 ? 1 : 0)); stumps.instanceMatrix.needsUpdate = true;
  }
  return { sync, reset() { last = null; falling.clear(); } };
}

export function makeGrass(scene, count) {
  const g = new THREE.BufferGeometry(), v = [], c = []; for (let b = 0; b < 5; b++) { const a = b * 1.26, x = Math.cos(a) * 0.13, z = Math.sin(a) * 0.13, w = 0.035, h = 0.34 + (b % 3) * 0.1, lx = Math.cos(a) * 0.16, lz = Math.sin(a) * 0.16; v.push(x - w, 0, z, x + w, 0, z, x + lx, h, z + lz); c.push(0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 1.25, 1.25, 1.25); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0.01)), 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.uDry = uDry; s.uniforms.uTime = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uDry,uTime;').replace('#include <color_vertex>', 'vColor=color*mix(vec3(.30,.44,.10),vec3(.72,.54,.22),uDry);').replace('#include <begin_vertex>', 'vec3 transformed=position;\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.25+instanceMatrix[3].z*.18;transformed.x+=sin(uTime*1.7+ph)*.16*position.y;\n#endif'); };
  const base = m.onBeforeCompile; m.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
  const R = mulberry32(77), spots = []; while (spots.length < count) { const x = (R() - 0.5) * 150, z = (R() - 0.5) * 150; if (Math.abs(x - riverX(z)) < RIVER_HALF + 1.2 || Math.hypot(x, z - 7) < 8) continue; spots.push([x, z, 0.7 + R() * 0.9, R() * 6.28]); }
  const im = new THREE.InstancedMesh(g, m, count); im.receiveShadow = true; im.frustumCulled = false; scene.add(im); const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return { sync(taken) { spots.forEach(([x, z, s, a], i) => { const ci = Math.floor((x - X0) / CS), cj = Math.floor((z - X0) / CS), hid = ci >= 0 && cj >= 0 && ci < N && cj < N && taken(ci, cj) !== undefined; M.compose(P.set(x, heightAt(x, z) - 0.03, z), Q.setFromAxisAngle(up, a), S.setScalar(hid ? 0.0001 : s)); im.setMatrixAt(i, M); }); im.instanceMatrix.needsUpdate = true; } };
}
