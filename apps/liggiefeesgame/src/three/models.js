// One builder per attraction. Each returns { group, tick(t, dt) }. The origin is the middle of the footprint at ground level,
// the front faces +z. Sizes are in metres. Footprints: a cell is 2 m.
import * as THREE from 'three';
import { mat, glowM, glow, T, bx, cy, sp, cone, cap, torus, rod, halo, pool, sayAll, bulbs, signTex, person, rnd, ctex } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RED = 0xc8321f, GREEN = 0x1f8a3c, GOLD = 0xf6c63a, CREAM = 0xf4ecd8;
const brass = () => mat(0xd9a63a, { metalness: 0.95, roughness: 0.28, envMapIntensity: 1.2 });
const out = (group, tick) => ({ group, tick: tick || null });

/* ---------- lights ---------- */
function candycane() {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 8; i++) pts.push(V(0, (i / 8) * 3.3, 0));
  for (let i = 1; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI * 0.98; pts.push(V(0.5 + 0.5 * Math.cos(a), 3.3 + 0.5 * Math.sin(a), 0)); }
  pts.push(V(1.0, 2.75, 0));
  const curve = new THREE.CatmullRomCurve3(pts), tex = T.stripe.clone(); tex.needsUpdate = true; tex.repeat.set(26, 1);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 140, 0.1, 10), mat(0xffffff, { map: tex, roughness: 0.35, emissive: 0x401010, emissiveIntensity: 0.4 })); g.add(m);
  cy(g, 0.22, 0.28, 0.18, mat(0x222831, { metalness: 0.6 }), 0, 0.09, 0);
  const lamp = sp(g, 0.2, glowM(0xffe2a0, 2.6), 1.0, 2.55, 0); cone(g, 0.22, 0.2, mat(0x222831), 1.0, 2.82, 0, 8);
  halo(g, 0xffc070, 1.8, 1.0, 2.55, 0, 0.5);
  const bp = []; for (let i = 0; i < 44; i++) { const p = curve.getPoint(i / 43), a = i * 1.7; bp.push([p.x + Math.cos(a) * 0.13, p.y, p.z + Math.sin(a) * 0.13]); }
  bulbs.add(bp, g, 'twinkle', 1.5, 0.7); pool(g, 0.5, 0, 5, 0xffb868, 0.3);
  g.position.x = 0; g.children.forEach((c) => { c.position.x -= 0.5; }); return out(sayAll(g));
}

function tunnel() {
  const g = new THREE.Group(), N = 13, R = 1.7, H = 2.1, bp = []; // H stretches the arches: 3.6 m high, well over a visitor's head
  for (let i = 0; i < N; i++) {
    const z = -6 + (i / (N - 1)) * 12;
    const a = torus(g, R, 0.07, mat(0xffffff, { emissive: 0x888888, emissiveIntensity: 0.2 }), 0, 0, z, 0, Math.PI); a.userData.arch = 1; a.scale.y = H;
    for (let k = 0; k < 20; k++) { const t = (k / 19) * Math.PI; bp.push([Math.cos(t) * (R + 0.02), Math.sin(t) * (R + 0.02) * H, z]); }
  }
  bulbs.add(bp, g, 'rows', 3, 1.1, 20);
  bx(g, 2.6, 0.04, 12.4, mat(0x2a2a30, { roughness: 0.4 }), 0, 0.05, 0);
  const strip = bx(g, 1.6, 0.03, 12, glowM(0xffd9a0, 0.9), 0, 0.08, 0);
  for (const z of [-6.4, 6.4]) for (const d of [-1, 1]) { cy(g, 0.12, 0.12, 2.3, mat(0xf4f0e8), d * R, 1.15, z); sp(g, 0.18, glowM(0xffd040, 2), d * R, 2.4, z); }
  halo(g, 0xffd9a0, 6, 0, 2.2, -6.8, 0.25); halo(g, 0xffd9a0, 6, 0, 2.2, 6.8, 0.25); pool(g, 0, 0, 14, 0xff9a60, 0.3);
  return out(sayAll(g));
}

function lit(g, c, k = 0.5) { return mat(c, { emissive: c, emissiveIntensity: k, roughness: 0.55 }); }

function santa() {
  const g = new THREE.Group(), red = lit(g, 0xe0231a, 0.55), white = lit(g, 0xfff4e8, 0.5), black = mat(0x15151a, { roughness: 0.4 });
  const body = cone(g, 0.95, 2.0, red, 0, 1.15, 0, 18); body.scale.z = 0.85;
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.12, 8, 28), white); hem.rotation.x = Math.PI / 2; hem.position.y = 0.2; hem.scale.y = 0.85; g.add(hem);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.09, 8, 24), black); belt.rotation.x = Math.PI / 2; belt.position.y = 1.15; g.add(belt); bx(g, 0.22, 0.2, 0.06, brass(), 0, 1.15, 0.5);
  sp(g, 0.52, red, 0, 1.95, 0).scale.set(1, 0.9, 0.85);
  sp(g, 0.3, mat(0xf0c090), 0, 2.45, 0.05); for (const d of [-1, 1]) sp(g, 0.04, black, d * 0.11, 2.5, 0.31, 8, 6);
  sp(g, 0.2, white, 0, 2.2, 0.2).scale.set(1.2, 1.1, 0.9); sp(g, 0.1, white, 0, 2.38, 0.3);
  cone(g, 0.3, 0.7, red, 0, 2.95, -0.02, 14).rotation.z = 0.25; sp(g, 0.1, white, 0.22, 3.2, 0); torus(g, 0.3, 0.07, white, 0, 2.66, 0, Math.PI / 2);
  for (const d of [-1, 1]) { cy(g, 0.17, 0.2, 0.5, black, d * 0.3, 0.25, 0.1); }
  const armL = cap(g, 0.13, 0.9, red, -0.85, 1.5, 0.05); armL.rotation.z = -0.5; sp(g, 0.14, white, -1.1, 1.1, 0.05);
  const armR = new THREE.Group(); armR.position.set(0.7, 1.9, 0); g.add(armR); const aR = cap(armR, 0.13, 0.9, red, 0.3, 0.2, 0); aR.rotation.z = 0.9; const hand = sp(armR, 0.15, white, 0.75, 0.6, 0);
  const sack = sp(g, 0.5, mat(0x8a5a30, { roughness: 0.9 }), -1.0, 0.5, -0.3); sack.scale.y = 1.1;
  bulbs.add(Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; return [Math.cos(a) * 0.97, 0.12, Math.sin(a) * 0.83]; }), g, 'warm', 1, 0.9);
  halo(g, 0xffa070, 5, 0, 1.8, 0.4, 0.28); pool(g, 0, 0, 7, 0xff8050, 0.35);
  return out(sayAll(g), (t) => { armR.rotation.z = Math.sin(t * 3) * 0.35 - 0.2; });
}

function reindeerModel(scale = 1, lights = true) {
  const g = new THREE.Group(), brown = mat(0x9a6a3c, { roughness: 0.6, emissive: 0x4a2a10, emissiveIntensity: 0.5 }), cream = lit(g, 0xf0dcc0, 0.4);
  const body = cap(g, 0.45, 0.9, brown, 0, 1.55, 0); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.8);
  const neck = cap(g, 0.22, 0.7, brown, 0.85, 2.0, 0); neck.rotation.z = -0.5;
  const head = new THREE.Group(); head.position.set(1.15, 2.45, 0); g.add(head);
  const skull = cap(head, 0.2, 0.3, brown, 0.15, -0.02, 0); skull.rotation.z = -Math.PI / 2 + 0.3; sp(head, 0.1, mat(0x201010), 0.45, -0.12, 0, 8, 6);
  const nose = sp(head, 0.14, glowM(0xff2010, 5), 0.52, -0.1, 0); halo(head, 0xff4030, 1.4, 0.52, -0.1, 0, 0.7);
  for (const d of [-1, 1]) { sp(head, 0.04, mat(0x101010), 0.3, 0.06, d * 0.16, 6, 4); const e = cap(head, 0.05, 0.25, brown, 0.0, 0.25, d * 0.12); e.rotation.x = d * 0.5;
    const a1 = rod(head, V(-0.05, 0.2, d * 0.1), V(-0.2, 0.85, d * 0.38), 0.035, cream), a2 = rod(head, V(-0.17, 0.7, d * 0.33), V(0.1, 1.0, d * 0.45), 0.025, cream), a3 = rod(head, V(-0.12, 0.55, d * 0.28), V(-0.45, 0.95, d * 0.4), 0.025, cream); }
  const legs = [];
  for (const [x, z] of [[0.6, 0.22], [0.6, -0.22], [-0.6, 0.22], [-0.6, -0.22]]) { const l = new THREE.Group(); l.position.set(x, 1.2, z); cy(l, 0.09, 0.06, 1.2, brown, 0, -0.6, 0, 8); cy(l, 0.1, 0.1, 0.1, mat(0x201010), 0, -1.17, 0, 8); g.add(l); legs.push(l); }
  sp(g, 0.14, cream, -1.1, 1.8, 0);
  if (lights) { const bp = []; for (let i = 0; i < 26; i++) { const a = i * 0.9; bp.push([Math.cos(a) * 0.5 * (i % 2 ? 1 : -1), 1.55 + Math.sin(a) * 0.45, Math.cos(i * 1.7) * 0.38]); } bulbs.add(bp, g, 'warm', 1, 0.9); }
  g.rotation.y = -Math.PI / 2; g.scale.setScalar(scale);
  const wrap = new THREE.Group(); wrap.add(g);
  return { wrap, head, legs, g };
}
function reindeer() {
  const r = reindeerModel(1), g = r.wrap; halo(g, 0xffb070, 5, 0, 1.6, 0, 0.2); pool(g, 0, 0, 7, 0xff9a50, 0.3);
  return out(sayAll(g), (t) => { r.head.rotation.z = Math.sin(t * 1.4) * 0.12; });
}

function snowman() {
  const g = new THREE.Group(), snow = mat(0xf8fbff, { roughness: 0.9, emissive: 0x8090b0, emissiveIntensity: 0.25 });
  sp(g, 1.05, snow, 0, 1.0, 0, 24, 18); sp(g, 0.78, snow, 0, 2.35, 0, 24, 18); const head = sp(g, 0.56, snow, 0, 3.4, 0, 24, 18);
  const nose = cone(g, 0.08, 0.5, mat(0xff7a1a), 0, 3.4, 0.7, 10); nose.rotation.x = Math.PI / 2;
  const coal = mat(0x15151a, { roughness: 0.5 }); for (const d of [-1, 1]) sp(g, 0.06, coal, d * 0.2, 3.58, 0.5, 8, 6);
  bx(g, 0.6, 0.14, 0.1, coal, 0, 3.58, 0.52); // sunglasses, it is summer
  for (let i = 0; i < 6; i++) { const a = -0.8 + (i / 5) * 1.6; sp(g, 0.035, coal, Math.sin(a) * 0.2, 3.27 - Math.abs(a) * 0.08, 0.52, 6, 4); }
  for (let i = 0; i < 3; i++) sp(g, 0.09, coal, 0, 2.55 - i * 0.42, 0.74 + (i === 0 ? 0 : 0.2), 8, 6);
  const sc = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.11, 8, 20), mat(RED, { emissive: RED, emissiveIntensity: 0.4 })); sc.rotation.x = Math.PI / 2; sc.position.y = 2.95; g.add(sc);
  cy(g, 0.62, 0.62, 0.05, mat(0x15151a), 0, 3.85, 0); cy(g, 0.38, 0.4, 0.55, mat(0x15151a), 0, 4.15, 0); cy(g, 0.4, 0.4, 0.1, mat(RED), 0, 3.97, 0);
  for (const d of [-1, 1]) { const a = rod(g, V(d * 0.7, 2.5, 0), V(d * 1.8, 3.1, 0), 0.05, mat(0x5a3a1a)); rod(g, V(d * 1.5, 2.95, 0), V(d * 1.8, 3.5, 0), 0.035, mat(0x5a3a1a)); }
  bulbs.add(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * 1.07, 1.0 + Math.sin(i * 1.3) * 0.2, Math.sin(a) * 1.07]; }), g, 'twinkle', 1.5, 0.8);
  halo(g, 0xaad0ff, 5, 0, 2.2, 0.5, 0.2); pool(g, 0, 0, 7, 0x80b0ff, 0.3);
  return out(sayAll(g));
}

function nutcracker() {
  const g = new THREE.Group(), blue = lit(g, 0x1c3f9a, 0.5), red = lit(g, 0xd0201a, 0.55), gold = glowM(0xffcc40, 1.2), skin = mat(0xf0c090);
  bx(g, 1.3, 0.2, 1.1, mat(0x5a3a1a), 0, 0.1, 0);
  for (const d of [-1, 1]) cy(g, 0.22, 0.24, 1.0, red, d * 0.28, 0.7, 0, 10);
  bx(g, 1.05, 1.0, 0.7, blue, 0, 1.7, 0); bx(g, 1.1, 0.12, 0.74, gold, 0, 1.2, 0);
  for (let i = 0; i < 4; i++) sp(g, 0.06, gold, -0.3 + i * 0.2, 1.7, 0.37, 8, 6);
  for (const d of [-1, 1]) { cap(g, 0.14, 0.7, blue, d * 0.68, 1.65, 0); sp(g, 0.16, mat(0xffffff), d * 0.68, 1.2, 0); sp(g, 0.18, gold, d * 0.6, 2.15, 0, 8, 6); }
  sp(g, 0.4, skin, 0, 2.45, 0); bx(g, 0.5, 0.18, 0.1, mat(0xfff4e8), 0, 2.28, 0.34); bx(g, 0.2, 0.3, 0.1, mat(0x201010), 0, 2.12, 0.36);
  for (const d of [-1, 1]) sp(g, 0.05, mat(0x101010), d * 0.14, 2.52, 0.34, 6, 4);
  cy(g, 0.36, 0.42, 0.9, mat(0x15151a, { roughness: 0.4 }), 0, 3.05, 0); cy(g, 0.43, 0.43, 0.1, gold, 0, 2.7, 0); sp(g, 0.1, glowM(0xff4020, 3), 0, 3.55, 0);
  const sw = rod(g, V(0.7, 1.3, 0.2), V(0.9, 2.9, 0.2), 0.05, mat(0xd0d0d8, { metalness: 0.9, roughness: 0.2 }));
  bulbs.add(Array.from({ length: 20 }, (_, i) => [-0.52 + (i % 10) * 0.115, i < 10 ? 2.28 : 0.35, 0.58]), g, 'chase', 2, 0.8);
  halo(g, 0xff9060, 4, 0, 1.8, 0.6, 0.2); pool(g, 0, 0, 5, 0xff8a60, 0.3);
  return out(sayAll(g));
}

function strings(kind) {
  return () => {
    const g = new THREE.Group(), L = 7.2, bp = [], wire = [];
    for (const z of [-L / 2, L / 2]) { cy(g, 0.05, 0.07, 3.4, mat(0x2a2f38, { metalness: 0.6 }), 0, 1.7, z, 8); sp(g, 0.1, mat(0x2a2f38), 0, 3.42, z, 8, 6); }
    for (let k = 0; k < 2; k++) {
      const y0 = 3.3 - k * 0.45, sag = 0.7 + k * 0.1, pts = [];
      for (let i = 0; i <= 40; i++) { const u = i / 40, z = -L / 2 + u * L; pts.push(V(0.06 * k, y0 - Math.sin(u * Math.PI) * sag, z)); }
      const curve = new THREE.CatmullRomCurve3(pts); g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.012, 4), mat(0x0d0d0d)));
      for (let i = 0; i < 34; i++) { const p = curve.getPoint(i / 33); bp.push([p.x, p.y - 0.06, p.z]); }
    }
    bulbs.add(bp, g, kind === 'warm' ? 'warm' : 'chase', 3, 1, 12);
    halo(g, kind === 'warm' ? 0xffc070 : 0xffffff, 6, 0, 2.7, 0, kind === 'warm' ? 0.2 : 0.14); pool(g, 0, 0, 8, kind === 'warm' ? 0xffb060 : 0xa0b0ff, 0.25);
    return out(sayAll(g));
  };
}

/* ---------- trees ---------- */
function tierGeo(r, h, seed) {
  const g = new THREE.ConeGeometry(r, h, 16, 3, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), rim = y < -h * 0.4 ? 1 : 0, j = 1 + Math.sin(a * 7 + seed) * 0.09 * rim + Math.sin(a * 13 + seed * 2) * 0.05 * rim; p.setXYZ(i, x * j, y - rim * Math.abs(Math.sin(a * 7 + seed)) * 0.12 * h, z * j); }
  g.computeVertexNormals(); return g;
}
export { tierGeo };
function xmasTree(h, r, tiers, big) {
  return () => {
    const g = new THREE.Group(), fm = mat(0xffffff, { map: T.foliage, bumpMap: T.foliage, bumpScale: 1.5, roughness: 0.95, envMapIntensity: 0.2 });
    cy(g, r * 0.08, r * 0.12, h * 0.25, mat(0x4a3220, { roughness: 1 }), 0, h * 0.12, 0, 8);
    for (let i = 0; i < tiers; i++) { const rr = r * (1 - i * 0.2), hh = h * 0.42, c = new THREE.Mesh(tierGeo(rr, hh, i * 3), fm); c.position.y = h * 0.18 + i * (h * 0.6 / tiers) + hh / 2; c.rotation.y = i * 0.8; g.add(c); }
    const turns = big ? 11 : 5, N = big ? 130 : 44, pts = [], bp = [], rad = (y) => Math.max(0.04, r * (1 - (y - h * 0.2) / (h * 0.8)) * 0.97 + 0.04);
    for (let k = 0; k <= 220; k++) { const u = k / 220, y = h * 0.22 + u * h * 0.72, a = u * turns * 6.283; pts.push(V(Math.cos(a) * rad(y), y, Math.sin(a) * rad(y))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 280, 0.014, 4), mat(0x0d0d0d)));
    for (let k = 0; k < N; k++) { const u = k / N, y = h * 0.22 + u * h * 0.72, a = u * turns * 6.283; bp.push([Math.cos(a) * (rad(y) + 0.05), y, Math.sin(a) * (rad(y) + 0.05)]); }
    bulbs.add(bp, g, big ? 'chase' : 'twinkle', big ? 4 : 2.2, big ? 1.5 : 1.1);
    let tick = null;
    if (big) {
      const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rad2 = i % 2 ? 0.28 : 0.7; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rad2, Math.sin(a) * rad2); }
      const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.25).multiplyScalar(3.2) }));
      star.position.set(0, h + 0.5, -0.08); g.add(star); halo(g, 0xffd060, 7, 0, h + 0.55, 0, 0.55); halo(g, 0x40c060, h * 1.3, 0, h * 0.5, 0, 0.07);
      const cols = [RED, GREEN, GOLD, 0x3a86ff, 0xe07bd8, CREAM];
      for (let i = 0; i < 10; i++) { const s = rnd(0.35, 0.7), a = (i / 10) * 6.283 + 0.3, rr = r + rnd(0.2, 0.9), b = bx(g, s, s * 0.85, s, mat(cols[i % 6], { roughness: 0.35 }), Math.cos(a) * rr, s * 0.43, Math.sin(a) * rr); b.rotation.y = rnd(6); bx(b, s * 1.02, s * 0.86, s * 0.14, mat(GOLD, { metalness: 0.4, roughness: 0.3 }), 0, 0, 0); bx(b, s * 0.14, s * 0.86, s * 1.02, mat(GOLD, { metalness: 0.4, roughness: 0.3 }), 0, 0, 0); }
      tick = (t) => { star.rotation.y = t * 0.8; };
    }
    pool(g, 0, 0, r * 5, 0x60c080, big ? 0.22 : 0.15);
    return out(sayAll(g), tick);
  };
}

/* ---------- food and market ---------- */
const FOOD = {
  roosterkoek: { text: 'ROOSTERKOEK', bg: '#5a2a12', awn: 0xc8321f, body: 0x7a4a28, prop: 'braai' },
  boerie: { text: 'BOEREWORS ROLLS', bg: '#2a4a2a', awn: 0x2f8a46, body: 0x8a5a30, prop: 'grill' },
  hotdogs: { text: 'HOT DOGS', bg: '#7a1f16', awn: 0xd8402a, body: 0x6a4a2c, prop: 'hotdog' },
  burgers: { text: 'BURGERS', bg: '#3a2a1a', awn: 0xe0902a, body: 0x6a4a2c, prop: 'burger' },
  coffee: { text: 'COFFEE & COCOA', bg: '#3a2418', awn: 0x7a4a2a, body: 0x4a3020, prop: 'coffee' },
  slush: { text: 'SLUSH PUPPIES', bg: '#1a4a8a', awn: 0x2a86e0, body: 0x2a5a8a, prop: 'slush' },
  icecream: { text: 'ICE CREAM', bg: '#8a2a5a', awn: 0xff6aa8, body: 0xd878b0, prop: 'icecream' },
  koeksisters: { text: 'KOEKSISTERS', bg: '#7a4a10', awn: 0xe0b030, body: 0x8a5a20, prop: 'koek' },
  candyfloss: { text: 'CANDY FLOSS', bg: '#8a2a6a', awn: 0xff5aa8, body: 0xd878b0, prop: 'floss' },
  craft: { text: 'HANDMADE', bg: '#4a3a1a', awn: 0x8a9a5a, body: 0x6a5030, prop: 'craft' },
};
function stall(kind) {
  const sk = FOOD[kind];
  return () => {
    const g = new THREE.Group(), wood = mat(sk.body, { roughness: 0.7 }), steamers = [];
    bx(g, 3.5, 2.7, 0.14, wood, 0, 1.35, -1.3);
    for (const d of [-1, 1]) bx(g, 0.14, 2.7, 1.6, wood, d * 1.68, 1.35, -0.55);
    bx(g, 3.5, 1.05, 0.7, wood, 0, 0.52, 0.5);
    bx(g, 3.8, 0.08, 1.0, mat(0xffffff, { map: T.wood, roughness: 0.5 }), 0, 1.08, 0.5);
    bx(g, 3.1, 1.2, 0.03, glowM(0xffc880, 0.75), 0, 1.75, -1.22);
    const aw = new THREE.Group(); aw.position.set(0, 2.85, -1.35); aw.rotation.x = 0.26; g.add(aw);
    for (let i = 0; i < 9; i++) { const c = i % 2 ? CREAM : sk.awn, s = bx(aw, 0.43, 0.06, 2.9, mat(c, { roughness: 0.6 }), -1.72 + i * 0.43, 0, 1.45); const sc = new THREE.Mesh(new THREE.CircleGeometry(0.215, 10, 0, Math.PI), mat(c, { side: THREE.DoubleSide, roughness: 0.6 })); sc.position.set(-1.72 + i * 0.43, -0.03, 2.9); sc.rotation.z = Math.PI; aw.add(sc); }
    for (const d of [-1, 1]) cy(g, 0.045, 0.045, 2.85, mat(0xe8e0d0), d * 1.78, 1.42, 1.3, 6);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.78), new THREE.MeshStandardMaterial({ map: signTex(sk.text, sk.bg), emissive: 0xffffff, emissiveMap: signTex(sk.text, sk.bg), emissiveIntensity: 0.3, roughness: 0.8 })); sign.position.set(0, 3.55, 1.15); sign.rotation.x = -0.1; g.add(sign);
    bx(g, 2.7, 0.06, 0.06, mat(0x2a2a2a), 0, 3.12, 1.15);
    const bp = []; for (let i = 0; i < 12; i++) { const u = i / 11; bp.push([-1.75 + u * 3.5, 2.55 - Math.sin(u * Math.PI) * 0.18 - 0.04, 1.62]); } bulbs.add(bp, g, 'warm', 3, 1.1);
    const P = sk.prop, cc = (c, k = 1) => mat(c, { roughness: 0.4 });
    if (P === 'braai') { const d = cy(g, 0.45, 0.4, 0.8, mat(0x1d1d20, { roughness: 0.5 }), 2.35, 0.45, 0.4); cy(g, 0.4, 0.4, 0.04, glowM(0xff5a10, 1.6), 2.35, 0.86, 0.4); halo(g, 0xff7a20, 2, 2.35, 1.0, 0.4, 0.5); for (let i = 0; i < 4; i++) sp(g, 0.14, mat(0xd8a050), -0.9 + i * 0.3, 1.2, 0.5, 8, 6); steamers.push([2.35, 1.2, 0.4]); }
    if (P === 'grill') { bx(g, 1.2, 0.5, 0.6, mat(0x1d1d20), 0.9, 1.35, 0.5); for (let i = 0; i < 4; i++) { const s = cap(g, 0.05, 0.45, mat(0x8a3a20), 0.6 + i * 0.18, 1.65, 0.5); s.rotation.z = Math.PI / 2; } steamers.push([0.9, 1.8, 0.5]); }
    if (P === 'hotdog') { const h = cap(g, 0.3, 1.0, mat(0xd8a050), 0, 4.15, 0.7); h.rotation.z = Math.PI / 2; const s = cap(g, 0.2, 1.3, mat(0xb03a2a), 0, 4.3, 0.7); s.rotation.z = Math.PI / 2; torus(g, 0.12, 0.03, mat(0xffd040), 0, 4.46, 0.7, 0); }
    if (P === 'burger') { const y = 4.0; cy(g, 0.55, 0.62, 0.3, mat(0xd8902a, { roughness: 0.6 }), 0, y, 0.7, 20); cy(g, 0.62, 0.62, 0.1, mat(0x4a8a2a), 0, y + 0.18, 0.7, 20); cy(g, 0.6, 0.6, 0.18, mat(0x5a2a1a), 0, y + 0.3, 0.7, 20); cy(g, 0.62, 0.62, 0.06, mat(0xf0c030), 0, y + 0.42, 0.7, 20); const top = sp(g, 0.62, mat(0xe0a030, { roughness: 0.5 }), 0, y + 0.55, 0.7); top.scale.y = 0.6; }
    if (P === 'coffee') { const y = 4.0; cy(g, 0.5, 0.38, 0.8, mat(0xf4f0e8), 0, y, 0.7, 20); torus(g, 0.25, 0.07, mat(0xf4f0e8), 0.62, y, 0.7, 0); steamers.push([0, 4.5, 0.7], [0.1, 4.5, 0.7]); for (let i = 0; i < 2; i++) cy(g, 0.12, 0.1, 0.25, mat(0xf4f0e8), -1.0 + i * 0.3, 1.24, 0.5); }
    if (P === 'slush') { const cols = [0xff3a5a, 0x3ac0ff, 0x7aff5a]; cols.forEach((c, i) => { cy(g, 0.28, 0.28, 0.7, mat(c, { transparent: true, opacity: 0.85, emissive: c, emissiveIntensity: 0.5, roughness: 0.2 }), -0.9 + i * 0.9, 1.5, 0.5); cy(g, 0.3, 0.3, 0.06, mat(0x222222), -0.9 + i * 0.9, 1.88, 0.5); }); sp(g, 0.7, mat(0x3ac0ff, { emissive: 0x2a90ff, emissiveIntensity: 0.6, roughness: 0.3 }), 0, 4.0, 0.7); }
    if (P === 'icecream') { const c = cone(g, 0.5, 1.4, mat(0xd8a050), 0, 3.85, 0.7, 14); c.rotation.x = Math.PI; sp(g, 0.58, mat(0xff9ac8, { roughness: 0.4 }), 0, 4.75, 0.7); sp(g, 0.5, mat(0xf4ecd8, { roughness: 0.4 }), 0, 5.2, 0.7); sp(g, 0.1, glowM(0xff2040, 2), 0, 5.7, 0.7, 8, 6); }
    if (P === 'koek') { for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusKnotGeometry(0.45, 0.14, 40, 8, 2, 3), mat(0xe0a020, { roughness: 0.3, metalness: 0.3 })); t.position.set(0, 4.0 + i * 0.05, 0.7); t.rotation.set(Math.PI / 2, 0, i * 0.5); g.add(t); break; } }
    if (P === 'floss') { for (const [x, y, z, r, c] of [[0, 4.0, 0.7, 0.6, 0xff8ac8], [0.45, 4.25, 0.7, 0.45, 0xff6ab8], [-0.45, 4.2, 0.7, 0.42, 0xffa0d8], [0, 4.6, 0.7, 0.4, 0xff8ac8]]) sp(g, r, mat(c, { roughness: 0.9, emissive: c, emissiveIntensity: 0.3 }), x, y, z); cy(g, 0.04, 0.04, 1.2, mat(0xe8e0d0), 0, 3.4, 0.7, 6); }
    if (P === 'craft') { for (let i = 0; i < 5; i++) { cy(g, 0.1, 0.1, 0.3, mat(i % 2 ? 0xf4ecd8 : 0x8a3a2a), -1.2 + i * 0.5, 1.28, 0.55); sp(g, 0.05, glowM(0xffc060, 2.4), -1.2 + i * 0.5, 1.5, 0.55, 6, 4); } for (let i = 0; i < 3; i++) torus(g, 0.32, 0.07, mat(0x2f7a3a), -1.2 + i * 1.2, 2.0, -1.2, 0); for (const x of [-1.3, 0, 1.3]) { cy(g, 0.01, 0.01, 0.6, mat(0x222222), x, 2.45, 0.9, 4); sp(g, 0.14, glowM(0xffd090, 2.2), x, 2.12, 0.9, 8, 6); } }
    pool(g, 0, 1.5, 7, 0xffb060, 0.35); halo(g, 0xffb870, 3.4, 0, 1.6, 0.9, 0.4);
    const st = []; steamers.forEach(([x, y, z]) => { for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.puff, color: 0xcfd6e8, transparent: true, opacity: 0, depthWrite: false })); s.userData = { ph: i / 4, x, y, z }; g.add(s); st.push(s); } });
    return out(sayAll(g), (t) => { for (const s of st) { const u = (t * 0.25 + s.userData.ph) % 1; s.position.set(s.userData.x + Math.sin(u * 6 + s.userData.ph * 9) * 0.12, s.userData.y + u * 1.4, s.userData.z); s.scale.setScalar(0.3 + u * 0.8); s.material.opacity = Math.sin(u * Math.PI) * 0.22; } });
  };
}

function chalet() {
  const g = new THREE.Group(), wood = mat(0xffffff, { map: T.wood, roughness: 0.7 }), W = 4.6, D = 5.6, H = 2.6;
  bx(g, W, H, D, wood, 0, H / 2, 0);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, 1, 1, 4, 1).rotateY(Math.PI / 4), mat(0x6a2a1a, { roughness: 0.6 })); roof.scale.set(W * 0.82, 1.6, D * 0.82); roof.position.y = H + 0.8; g.add(roof);
  for (const d of [-1, 1]) bx(g, 0.2, 0.1, D + 0.3, mat(0xffffff, { emissive: 0x666666, emissiveIntensity: 0.3 }), d * (W * 0.5 + 0.02), H + 0.05, 0);
  bx(g, 2.4, 1.2, 0.1, glowM(0xffc070, 1.0), 0, 1.5, D / 2 + 0.03); bx(g, 2.9, 0.12, 0.8, mat(0xffffff, { map: T.wood }), 0, 0.95, D / 2 + 0.4);
  for (const d of [-1, 1]) { bx(g, 0.1, 1.3, 0.1, mat(0x3a2418), d * 1.3, 1.5, D / 2 + 0.05); }
  torus(g, 0.5, 0.12, mat(0x2f7a3a), 0, 2.2, D / 2 + 0.1, 0); sp(g, 0.1, mat(RED), 0, 1.7, D / 2 + 0.15, 8, 6);
  for (let i = 0; i < 4; i++) { cy(g, 0.1, 0.1, 0.25, mat(i % 2 ? CREAM : RED), -0.9 + i * 0.6, 1.1, D / 2 + 0.5); }
  const gp = []; for (let i = 0; i < 16; i++) { const u = i / 15; gp.push([-W / 2 + u * W, H - 0.05 - Math.sin(u * Math.PI) * 0.15, D / 2 + 0.12]); } for (let i = 0; i < 12; i++) { const u = i / 11; gp.push([-W / 2 - 0.1 + u * 0.1, H + 0.2 + u * 1.2, D / 2 * (1 - u * 0.0)]); }
  bulbs.add(gp, g, 'warm', 2, 1.1); bx(g, 3.4, 0.7, 0.08, new THREE.MeshStandardMaterial({ map: signTex('MARKET', '#3a1f14'), emissive: 0xffffff, emissiveMap: signTex('MARKET', '#3a1f14'), emissiveIntensity: 0.25 }), 0, H + 0.15, D / 2 + 0.55);
  const tr = new THREE.Mesh(tierGeo(0.5, 1.2, 1), mat(0x2f6a3a)); tr.position.set(W / 2 + 0.6, 0.7, D / 2 - 0.4); g.add(tr);
  halo(g, 0xffb870, 5, 0, 1.6, D / 2 + 0.6, 0.35); pool(g, 0, D / 2, 8, 0xffb060, 0.3);
  return out(sayAll(g));
}

function postbox() {
  const g = new THREE.Group(), red = mat(0xd0201a, { roughness: 0.35, emissive: 0x400808, emissiveIntensity: 0.4 }), gold = brass();
  cy(g, 0.5, 0.55, 1.6, red, 0, 0.8, 0, 20); const dome = sp(g, 0.5, red, 0, 1.6, 0, 20, 10); dome.scale.y = 0.6;
  bx(g, 0.55, 0.08, 0.04, mat(0x101010), 0, 1.2, 0.52); torus(g, 0.5, 0.03, gold, 0, 0.35, 0, Math.PI / 2); torus(g, 0.5, 0.03, gold, 0, 1.45, 0, Math.PI / 2);
  cy(g, 0.04, 0.04, 1.4, gold, 0, 2.3, 0, 6); const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.14 : 0.35; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }), glowM(0xffcc40, 3)); star.position.set(0, 3.2, -0.04); g.add(star);
  bx(g, 1.3, 0.38, 0.06, new THREE.MeshStandardMaterial({ map: signTex('SANTA', '#2a6a3a', '#fff'), emissive: 0xffffff, emissiveMap: signTex('SANTA', '#2a6a3a', '#fff'), emissiveIntensity: 0.3 }), 0, 2.0, 0.55);
  bulbs.add(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 6.283; return [Math.cos(a) * 0.52, 1.0, Math.sin(a) * 0.52]; }), g, 'chase', 2, 0.9);
  halo(g, 0xffc070, 3.5, 0, 3.0, 0, 0.45); pool(g, 0, 0, 4, 0xffa060, 0.3);
  return out(sayAll(g), (t) => { star.rotation.y = t; });
}

function grotto() {
  const g = new THREE.Group(), wall = mat(0xe9dcc6, { roughness: 0.8 }), red = mat(0xa8281c, { roughness: 0.6 }), W = 7.6;
  bx(g, W, 0.3, 7.6, mat(0xffffff, { map: T.wood }), 0, 0.15, 0.2);
  bx(g, W - 0.8, 3.0, 4.4, wall, 0, 1.8, -1.4);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, 1, 1, 4).rotateY(Math.PI / 4), red); roof.scale.set((W - 0.8) * 0.9, 2.6, 4.4 * 0.95); roof.position.set(0, 4.6, -1.4); g.add(roof);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.12, 8, 24, Math.PI), mat(0xfff4e8)); rim.position.set(0, 1.0, 0.82); g.add(rim);
  bx(g, 3.6, 2.3, 0.1, glowM(0xffb860, 0.95), 0, 1.45, 0.78);
  // santa on his chair, elves around
  bx(g, 1.3, 1.5, 0.5, mat(0x8a2a1a), 0, 1.15, -0.8); bx(g, 1.1, 0.5, 0.9, mat(0x8a2a1a), 0, 0.55, -0.3);
  const s = person(0xd0201a, 0xd0201a, 0xf0c090, 1.9, 'santa'); s.position.set(0, 0.3, -0.35); s.scale.z = 0.9; g.add(s);
  const beard = sp(s, 0.2, mat(0xffffff), 0, 1.44, 0.14); beard.scale.set(1.2, 1.3, 0.8);
  const elves = []; [[-1.5, 0.1, 0x2a8a3a], [1.5, 0.1, 0x2a8a3a], [-1.1, 0.7, 0xc8321f], [1.1, 0.7, 0xc8321f]].forEach(([x, z, c], i) => { const e = person(c, c === 0x2a8a3a ? 0xc8321f : 0x2a8a3a, 0xf0c090, 1.25, 'elf'); e.position.set(x, 0.3, z); e.rotation.y = -x * 0.3; g.add(e); elves.push(e); });
  const tr = new THREE.Mesh(tierGeo(0.9, 2.4, 2), mat(0x2f6a3a)); tr.position.set(2.6, 1.5, -1.0); g.add(tr);
  for (const d of [-1, 1]) { cy(g, 0.12, 0.12, 2.4, mat(0xffffff, { map: T.stripe }), d * 2.2, 1.3, 3.2, 10); sp(g, 0.18, glowM(0xffd040, 2), d * 2.2, 2.6, 3.2); }
  const rp = new THREE.CatmullRomCurve3([V(-2.2, 1.2, 3.2), V(-1, 0.85, 3.3), V(0, 0.85, 3.3), V(1, 0.85, 3.3), V(2.2, 1.2, 3.2)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(rp, 20, 0.05, 6), mat(RED)));
  bx(g, 3.4, 0.7, 0.08, new THREE.MeshStandardMaterial({ map: signTex("SANTA'S GROTTO", '#7a1f16'), emissive: 0xffffff, emissiveMap: signTex("SANTA'S GROTTO", '#7a1f16'), emissiveIntensity: 0.3 }), 0, 3.3, 1.0);
  const bp = []; for (let i = 0; i < 24; i++) { const u = i / 23; bp.push([-W / 2 + 0.4 + u * (W - 0.8), 3.1 - Math.sin(u * Math.PI) * 0.2, 0.85]); } bulbs.add(bp, g, 'chase', 3, 1.1);
  halo(g, 0xffb060, 8, 0, 1.6, 1.2, 0.4); pool(g, 0, 1, 12, 0xff9a50, 0.35);
  return out(sayAll(g), (t) => { elves.forEach((e, i) => { e.position.y = 0.3 + Math.abs(Math.sin(t * 3 + i)) * 0.08; }); });
}

function gingerbread() {
  const g = new THREE.Group(), cook = mat(0xffffff, { map: T.cookie, roughness: 0.9 }), ice = mat(0xfffaf0, { roughness: 0.5 }), W = 5.4, D = 4.8, H = 3;
  bx(g, W, H, D, cook, 0, H / 2, 0);
  const rg = new THREE.Group(); rg.position.set(0, H, 0); g.add(rg);
  for (const d of [-1, 1]) { const s = bx(rg, W + 0.6, 0.3, D / 2 / Math.cos(0.7) + 0.5, cook, 0, 0, 0); s.position.set(0, D / 4 * Math.tan(0.7), d * D / 4); s.rotation.x = d * 0.7; bx(s, W + 0.7, 0.14, 0.3, ice, 0, 0.18, d * 0.9); for (let i = 0; i < 8; i++) { const gd = sp(s, 0.17, mat([0xe0242a, 0x2aa84a, 0xffd22a, 0xe07bd8, 0x3a86ff][i % 5], { roughness: 0.25 }), -W / 2 + 0.4 + i * (W / 7.2), 0.22, -d * 0.5, 10, 8); } }
  bx(g, W + 0.8, 0.14, 0.3, ice, 0, H + D / 4 * Math.tan(0.7) + 0.25, 0);
  bx(g, 0.9, 1.5, 0.9, cook, -1.5, H + 1.6, -0.6); bx(g, 1.0, 0.2, 1.0, ice, -1.5, H + 2.4, -0.6);
  bx(g, 1.5, 2.2, 0.15, mat(0x4a2a18, { roughness: 0.6 }), 0, 1.1, D / 2 + 0.04); sp(g, 0.1, glowM(0xffd040, 1.5), 0.5, 1.1, D / 2 + 0.15, 8, 6);
  torus(g, 0.78, 0.09, ice, 0, 2.2, D / 2 + 0.06, 0, Math.PI);
  for (const d of [-1, 1]) { bx(g, 1.1, 1.1, 0.1, glowM(0xffc070, 0.9), d * 1.9, 1.7, D / 2 + 0.04); bx(g, 1.3, 0.12, 0.14, ice, d * 1.9, 2.3, D / 2 + 0.06); bx(g, 1.3, 0.12, 0.14, ice, d * 1.9, 1.1, D / 2 + 0.06); bx(g, 0.12, 1.3, 0.14, ice, d * 1.9 - 0.6, 1.7, D / 2 + 0.06); bx(g, 0.12, 1.3, 0.14, ice, d * 1.9 + 0.6, 1.7, D / 2 + 0.06); }
  for (const [x, z] of [[-W / 2, D / 2], [W / 2, D / 2], [-W / 2, -D / 2], [W / 2, -D / 2]]) { const p = cy(g, 0.13, 0.13, H + 0.3, mat(0xffffff, { map: T.stripe }), x, H / 2, z, 10); }
  for (let i = 0; i < 7; i++) { const x = -2.5 + i * 0.85, c = [0xe0242a, 0x2aa84a, 0xffd22a, 0xe07bd8, 0x3a86ff][i % 5]; cy(g, 0.03, 0.03, 0.9, mat(0xffffff), x, 0.45, D / 2 + 1.4 + (i % 2) * 0.5, 5); cy(g, 0.3, 0.3, 0.07, mat(c, { roughness: 0.2, emissive: c, emissiveIntensity: 0.3 }), x, 1.0, D / 2 + 1.4 + (i % 2) * 0.5, 16).rotation.x = Math.PI / 2; }
  for (let i = 0; i < 9; i++) { const c = [0xe0242a, 0x2aa84a, 0xffd22a, 0xe07bd8][i % 4]; sp(g, 0.28, mat(c, { roughness: 0.2, emissive: c, emissiveIntensity: 0.25 }), -2.3 + i * 0.55, 0.28, D / 2 + 2.3 + (i % 3) * 0.2, 10, 8); }
  const bp = []; for (let i = 0; i < 26; i++) { const u = i / 25; bp.push([-W / 2 + u * W, H + 0.02 + u * 0, D / 2 + 0.1]); } for (let i = 0; i < 18; i++) { const a = (i / 17); bp.push([-W / 2 + a * W, 0.3, D / 2 + 0.2]); }
  bulbs.add(bp, g, 'chase', 2.4, 1);
  halo(g, 0xffb060, 8, 0, 1.8, D / 2 + 0.6, 0.35); pool(g, 0, 1.2, 12, 0xffa060, 0.32);
  return out(sayAll(g));
}

/* ---------- fun ---------- */
function bull() {
  const g = new THREE.Group(), pad = mat(0xe83a5a, { roughness: 0.6 });
  const mat_ = cy(g, 3.4, 3.5, 0.5, pad, 0, 0.25, 0, 32); torus(g, 3.4, 0.35, mat(0x2a86e0, { roughness: 0.5 }), 0, 0.55, 0, Math.PI / 2);
  const arena = new THREE.Group(); g.add(arena);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.2; const p = cy(arena, 0.2, 0.22, 1.5, mat(0xf4f0e8, { roughness: 0.5 }), Math.cos(a) * 3.55, 1.0, Math.sin(a) * 3.55, 10); sp(arena, 0.25, glowM(0xffd040, 1.5), Math.cos(a) * 3.55, 1.85, Math.sin(a) * 3.55, 8, 6); }
  const bullG = new THREE.Group(); bullG.position.y = 1.0; g.add(bullG);
  cy(g, 0.35, 0.5, 0.7, mat(0x3a3a42), 0, 0.85, 0, 12);
  const brown = mat(0x4a2a1a, { roughness: 0.6 });
  const b = cap(bullG, 0.45, 1.1, brown, 0, 0.55, 0); b.rotation.z = Math.PI / 2; const hd = sp(bullG, 0.38, brown, 1.2, 0.7, 0); hd.scale.x = 1.2;
  for (const d of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 12, Math.PI * 0.9), mat(0xf4ecd8)); h.position.set(1.15, 0.95, d * 0.32); h.rotation.set(d * 1.2, 0.3, 0.6); bullG.add(h); sp(bullG, 0.05, glowM(0xff2020, 3), 1.52, 0.78, d * 0.16, 6, 4); }
  const seat = bx(bullG, 0.7, 0.1, 0.5, mat(0x7a2a1a), 0, 1.05, 0); const tail = rod(bullG, V(-1.0, 0.7, 0), V(-1.5, 0.2, 0), 0.04, brown);
  bx(g, 3.2, 0.7, 0.08, new THREE.MeshStandardMaterial({ map: signTex('RODEO BULL', '#5a1f14'), emissive: 0xffffff, emissiveMap: signTex('RODEO BULL', '#5a1f14'), emissiveIntensity: 0.3 }), 0, 3.0, -3.6).add(new THREE.Object3D());
  cy(g, 0.08, 0.08, 2.6, mat(0x3a3a42), -1.5, 1.3, -3.6, 8); cy(g, 0.08, 0.08, 2.6, mat(0x3a3a42), 1.5, 1.3, -3.6, 8);
  const bp = []; for (let i = 0; i < 36; i++) { const a = (i / 36) * 6.283; bp.push([Math.cos(a) * 3.45, 0.62, Math.sin(a) * 3.45]); } bulbs.add(bp, g, 'chase', 4, 1);
  halo(g, 0xff7a80, 7, 0, 1.4, 0, 0.2); pool(g, 0, 0, 12, 0xff6a70, 0.3);
  return out(sayAll(g), (t) => { bullG.rotation.z = Math.sin(t * 2.6) * 0.18; bullG.rotation.x = Math.sin(t * 1.7) * 0.1; bullG.rotation.y = t * 0.8; bullG.position.y = 1.0 + Math.abs(Math.sin(t * 2.6)) * 0.12; });
}

function watergun() {
  const g = new THREE.Group(), bl = mat(0x2a86e0, { roughness: 0.5 }), rd = mat(0xe8402a, { roughness: 0.5 }), jets = [];
  [[-3.5, -3.5, bl], [3.5, 3.5, rd], [3.5, -3.5, rd], [-3.5, 3.5, bl], [0, 0, null], [-1.8, 1.4, rd], [1.8, -1.4, bl], [0, -3.8, bl], [0, 3.8, rd]].forEach(([x, z, m], i) => {
    if (!m) { const t = cy(g, 0.9, 0.9, 1.2, mat(0x8a5a30), 0, 3.2, 0, 14); for (const d of [-1, 1]) rod(g, V(d * 0.7, 0, d * 0.7), V(d * 0.5, 2.6, d * 0.5), 0.07, mat(0x3a3a42)); rod(g, V(0.7, 0, -0.7), V(0.5, 2.6, -0.5), 0.07, mat(0x3a3a42)); rod(g, V(-0.7, 0, 0.7), V(-0.5, 2.6, 0.5), 0.07, mat(0x3a3a42)); cone(g, 1.0, 0.7, mat(0x3a6a8a), 0, 4.15, 0, 14); halo(g, 0x80c0ff, 4, 0, 3.2, 0, 0.3); return; }
    const w = bx(g, 1.8, 1.4 + (i % 3) * 0.3, 1.0, m, x, 0.8, z); w.rotation.y = (i % 2) * 0.6 + 0.3; const nz = cy(g, 0.05, 0.05, 0.5, mat(0x222222), x, 1.8 + (i % 3) * 0.3, z, 6); jets.push([x, 1.9 + (i % 3) * 0.3, z, (Math.atan2(-z, -x))]);
  });
  const N = 160, pos = new Float32Array(N * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: T.glow, color: new THREE.Color(0.6, 0.85, 1).multiplyScalar(1.6), size: 0.28, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; g.add(pts);
  const sidx = Array.from({ length: N }, (_, i) => i % jets.length), ph = Array.from({ length: N }, () => rnd(1));
  bx(g, 3.0, 0.7, 0.08, new THREE.MeshStandardMaterial({ map: signTex('WATER WARS', '#1a4a8a'), emissive: 0xffffff, emissiveMap: signTex('WATER WARS', '#1a4a8a'), emissiveIntensity: 0.3 }), 0, 3.0, 4.9);
  cy(g, 0.08, 0.08, 3.0, mat(0x3a3a42), -1.4, 1.5, 4.9, 8); cy(g, 0.08, 0.08, 3.0, mat(0x3a3a42), 1.4, 1.5, 4.9, 8);
  halo(g, 0x80c0ff, 9, 0, 2, 0, 0.18); pool(g, 0, 0, 14, 0x60a0ff, 0.25);
  return out(sayAll(g), (t) => { for (let i = 0; i < N; i++) { const j = jets[sidx[i]], u = (t * 0.8 + ph[i]) % 1, sp_ = 4.2; pos[i * 3] = j[0] + Math.cos(j[3]) * sp_ * u; pos[i * 3 + 1] = j[1] + 3.2 * u - 5.5 * u * u; pos[i * 3 + 2] = j[2] + Math.sin(j[3]) * sp_ * u; } geo.attributes.position.needsUpdate = true; });
}

function axe() {
  const g = new THREE.Group(), wood = mat(0xffffff, { map: T.wood, roughness: 0.7 }), steel = mat(0x3a3a42, { metalness: 0.7, roughness: 0.4 });
  bx(g, 6, 0.2, 8, mat(0x4a4a50, { roughness: 0.9 }), 0, 0.1, 0);
  for (const x of [-2, 0, 2]) { bx(g, 0.2, 3.0, 8, wood, x, 1.5, 0); }
  for (const x of [-2.9, 2.9]) bx(g, 0.2, 3.0, 8, wood, x, 1.5, 0);
  bx(g, 6, 0.2, 8, wood, 0, 3.05, 0);
  for (const x of [-1, 1]) { const tex = ctex(128, 128, (c, w, h) => { const cols = ['#f4f0e8', '#1a1a1a', '#2a86e0', '#d8402a', '#ffd040']; for (let i = 0; i < 5; i++) { c.fillStyle = cols[i]; c.beginPath(); c.arc(64, 64, 62 - i * 12, 0, 7); c.fill(); } });
    const t = new THREE.Mesh(new THREE.CircleGeometry(1.1, 28), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); t.position.set(x * 2.0 + (x < 0 ? 0.0 : 0), 1.7, -3.7); g.add(t); bx(g, 2.4, 2.6, 0.2, wood, x * 2.0, 1.4, -3.85);
    for (let i = 0; i < 3; i++) { const a = new THREE.Group(); a.position.set(x * 2.0 + rnd(-0.6, 0.6), 1.7 + rnd(-0.6, 0.6), -3.65); bx(a, 0.05, 0.6, 0.05, wood, 0, 0, 0.3).rotation.x = Math.PI / 2; bx(a, 0.3, 0.2, 0.05, steel, 0, 0.1, 0); g.add(a); } }
  for (const x of [-1, 1]) { bx(g, 0.6, 0.05, 2, mat(0xe8402a), x * 2.0 - 0.0, 0.22, 2.2); }
  for (let i = 0; i < 8; i++) { cy(g, 0.12, 0.12, 0.6, mat(0xffffff, { map: T.stripe }), -2.7 + i * 0.77, 3.4, 4.1, 8); }
  bx(g, 4.6, 0.8, 0.1, new THREE.MeshStandardMaterial({ map: signTex('AXE THROWING', '#4a1a12'), emissive: 0xffffff, emissiveMap: signTex('AXE THROWING', '#4a1a12'), emissiveIntensity: 0.3 }), 0, 3.9, 3.95);
  const bp = []; for (let i = 0; i < 22; i++) { const u = i / 21; bp.push([-2.9 + u * 5.8, 3.0 - Math.sin(u * Math.PI) * 0.15, 4.0]); } bulbs.add(bp, g, 'warm', 2, 1.1);
  halo(g, 0xffa050, 8, 0, 2, 0, 0.25); pool(g, 0, 0, 12, 0xff9040, 0.3);
  return out(sayAll(g));
}

/* ---------- stage ---------- */
function stage() {
  const g = new THREE.Group(), black = mat(0x15161c, { roughness: 0.5, metalness: 0.5 }), deck = mat(0xffffff, { map: T.wood, roughness: 0.55 });
  bx(g, 11.6, 1.0, 7.4, deck, 0, 0.5, 0); bx(g, 11.8, 0.1, 7.6, mat(0xf4f0e8), 0, 1.02, 0);
  for (const x of [-5.2, 5.2]) { bx(g, 0.35, 8.2, 0.35, mat(0xb8bcc8, { metalness: 0.8, roughness: 0.3 }), x, 5.1, -3.2); bx(g, 0.35, 8.2, 0.35, mat(0xb8bcc8, { metalness: 0.8, roughness: 0.3 }), x, 5.1, 2.5); }
  const beam = mat(0xb8bcc8, { metalness: 0.8, roughness: 0.3 }); bx(g, 11.2, 0.4, 0.4, beam, 0, 8.9, -3.2); bx(g, 11.2, 0.4, 0.4, beam, 0, 8.9, 2.5); bx(g, 11.2, 0.4, 0.4, beam, 0, 8.9, -0.3);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.6), new THREE.MeshBasicMaterial({ color: 0xffffff })); scr.position.set(0, 4.3, -3.0); g.add(scr);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 140; const cx = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; scr.material.map = tex; scr.material.color.setScalar(1.3);
  for (const x of [-5.3, 5.3]) { bx(g, 1.2, 3.2, 1.0, black, x, 2.6, 0.3); for (const y of [1.6, 2.4, 3.2]) { sp(g, 0.28, mat(0x2a2a30), x, y + 0.2, 0.82, 10, 8); } }
  const cols = [0xff3050, 0x40a0ff, 0x60ff80, 0xffd040, 0xff60e0], beams = [];
  for (let i = 0; i < 6; i++) { const c = cols[i % 5], L = 12, cone_ = new THREE.Mesh(new THREE.ConeGeometry(1.2, L, 14, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.7), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); const piv = new THREE.Group(); piv.position.set(-4.4 + i * 1.76, 8.6, 2.4); cone_.position.y = -L / 2; piv.add(cone_); g.add(piv); beams.push([piv, i]); sp(g, 0.18, glowM(c, 3), -4.4 + i * 1.76, 8.5, 2.4, 8, 6); }
  bx(g, 6.4, 1.0, 0.1, new THREE.MeshStandardMaterial({ map: signTex('LIGGIEfees LIVE', '#7a1f16'), emissive: 0xffffff, emissiveMap: signTex('LIGGIEfees LIVE', '#7a1f16'), emissiveIntensity: 0.35 }), 0, 7.6, 2.3);
  const band = [[-2.6, 0xc8321f], [-0.9, 0x2a86e0], [1.0, 0x46d37a], [2.7, 0xf6c63a]].map(([x, c], i) => { const p = person(c, c, [0xe0ac69, 0x8d5524, 0xf1c27d, 0x5c3a1e][i], 1.75, 'santa'); p.position.set(x, 1.05, -0.4); g.add(p); return p; });
  const drum = cy(g, 0.5, 0.5, 0.6, mat(0xd0201a), 1.0, 1.4, -1.4, 18); cy(g, 0.35, 0.35, 0.4, mat(0xd0201a), -0.1, 1.6, -1.6, 14); for (const x of [0.5, 1.5]) cy(g, 0.35, 0.35, 0.03, brass(), x, 2.1, -1.5, 14);
  const bp = []; for (let i = 0; i < 40; i++) { const u = i / 39; bp.push([-5.6 + u * 11.2, 8.7, 2.5]); } bulbs.add(bp, g, 'chase', 4, 1.2);
  halo(g, 0xffa0c0, 14, 0, 4, 1, 0.12); pool(g, 0, 6, 20, 0xff9ad0, 0.2);
  return out(sayAll(g), (t) => { beams.forEach(([p, i]) => { p.rotation.z = Math.sin(t * 0.9 + i) * 0.7; p.rotation.x = 0.3 + Math.sin(t * 0.7 + i * 1.7) * 0.35; }); band.forEach((p, i) => { p.position.y = 1.05 + Math.abs(Math.sin(t * 4 + i)) * 0.06; p.rotation.z = Math.sin(t * 2 + i) * 0.05; });
    const c = cx, W = 256, H = 140, hh = (t * 40) % 360; const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, `hsl(${hh},90%,55%)`); gr.addColorStop(1, `hsl(${(hh + 120) % 360},90%,45%)`); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.85)'; c.font = 'bold 36px Georgia'; c.textAlign = 'center'; c.fillText('OUR TOWN', W / 2, 56); c.fillText('OUR LIGHTS', W / 2, 100); tex.needsUpdate = true; });
}

/* ---------- dream rides ---------- */
function sleigh() {
  const g = new THREE.Group(), RX = 6.4, RZ = 3.4;
  const track = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 60), glowM(0xffffff, 0.8)); track.rotation.x = Math.PI / 2; track.scale.set(RX, RZ, 1); track.position.y = 0.05; g.add(track);
  const car = new THREE.Group(); g.add(car);
  const rm = mat(0xc8321f, { roughness: 0.4, emissive: 0x300808, emissiveIntensity: 0.4 });
  bx(car, 1.4, 0.6, 2.6, rm, 0, 0.8, 0); bx(car, 1.5, 0.18, 2.8, brass(), 0, 0.45, 0); for (const d of [-1, 1]) { const run = bx(car, 0.1, 0.12, 3.1, brass(), d * 0.7, 0.18, 0); torus(car, 0.4, 0.06, brass(), d * 0.7, 0.55, 1.5, 0, Math.PI * 0.8).rotation.y = Math.PI / 2; }
  bx(car, 1.4, 0.8, 0.2, rm, 0, 1.4, -1.2); const s = person(0xd0201a, 0xd0201a, 0xf0c090, 1.6, 'santa'); s.position.set(-0.25, 0.8, -0.4); s.rotation.y = 0; car.add(s);
  const k = person(0x3a86ff, 0xf4f0e8, 0xc68642, 1.1, 'santa'); k.position.set(0.3, 0.8, 0.3); car.add(k);
  const sack = sp(car, 0.5, mat(0x8a5a30), 0, 1.3, -1.2); sack.scale.y = 1.1;
  const deer = [0, 1].map((i) => { const r = reindeerModel(0.8, true); r.wrap.position.set(i ? 0.8 : -0.8, 0, 3.8); car.add(r.wrap); return r; });
  bulbs.add(Array.from({ length: 14 }, (_, i) => [-0.7 + (i % 7) * 0.23, 1.15, 1.3 - Math.floor(i / 7) * 2.6]), car, 'chase', 3, 1);
  halo(car, 0xffb060, 5, 0, 1.0, 0, 0.3);
  const pts = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283; pts.push([Math.cos(a) * RX, 0.12, Math.sin(a) * RZ]); } bulbs.add(pts, g, 'twinkle', 2, 1);
  pool(g, 0, 0, 20, 0xffa060, 0.2);
  return out(sayAll(g), (t) => { const a = t * 0.28, x = Math.cos(a) * RX, z = Math.sin(a) * RZ; car.position.set(x, 0, z); const dx = -Math.sin(a) * RX, dz = Math.cos(a) * RZ; car.rotation.y = Math.atan2(dx, dz); deer.forEach((r, i) => { r.legs.forEach((l, k2) => { l.rotation.z = Math.sin(t * 5 + k2 * 1.6) * 0.5; }); r.wrap.position.y = Math.abs(Math.sin(t * 5 + i)) * 0.1; }); });
}

function carousel() {
  const g = new THREE.Group(), S = 2.5; const inner = new THREE.Group(); inner.scale.setScalar(S); g.add(inner);
  const b = brass();
  cy(inner, 1.95, 2, 0.28, mat(0xffffff, { map: T.wood, roughness: 0.6 }), 0, 0.14, 0, 32);
  torus(inner, 1.97, 0.05, b, 0, 0.3, 0, Math.PI / 2); cy(inner, 2.25, 2.3, 0.1, mat(0x8a8272, { roughness: 0.9 }), 0, 0.05, 0, 32);
  const rot = new THREE.Group(); inner.add(rot);
  cy(rot, 0.42, 0.42, 2.9, mat(0xfff0d0, { roughness: 0.3, metalness: 0.4 }), 0, 1.7, 0, 16);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, m = bx(rot, 0.3, 2, 0.02, mat(0xdfe8ff, { metalness: 1, roughness: 0.08, envMapIntensity: 1.8 }), Math.cos(a) * 0.43, 1.7, Math.sin(a) * 0.43); m.rotation.y = -a + Math.PI / 2; }
  cy(rot, 0.55, 0.45, 0.12, b, 0, 3.2, 0, 16);
  const cols = [0xf4f0e8, 0xc98a55, 0x2a2a30, 0xe8d3a8, 0xf4f0e8, 0xa05a38], horses = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, R = [1.25, 1.6][i % 2], r = reindeerlessHorse(cols[i % 6], b); r.position.set(Math.cos(a) * R, 0.9, Math.sin(a) * R); r.rotation.y = -(a + Math.PI / 2); r.scale.setScalar(1.15); cy(rot, 0.018, 0.018, 2.5, b, Math.cos(a) * R, 1.95, Math.sin(a) * R, 6); rot.add(r); horses.push([r, a]); }
  const cg = new THREE.ConeGeometry(2.15, 1.15, 16, 1, true).toNonIndexed(), ca = new Float32Array(cg.attributes.position.count * 3), A = new THREE.Color(RED), B = new THREE.Color(CREAM);
  for (let f = 0; f < cg.attributes.position.count / 3; f++) { const c = f % 2 ? A : B; for (let v = 0; v < 3; v++) ca.set([c.r, c.g, c.b], (f * 3 + v) * 3); }
  cg.setAttribute('color', new THREE.BufferAttribute(ca, 3)); const roof = new THREE.Mesh(cg, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 })); roof.position.y = 3.85; inner.add(roof);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, sc = new THREE.Mesh(new THREE.CircleGeometry(0.26, 10, 0, Math.PI), mat(i % 2 ? CREAM : RED, { side: THREE.DoubleSide, roughness: 0.55 })); sc.position.set(Math.cos(a) * 2.07, 3.29, Math.sin(a) * 2.07); sc.rotation.set(0, -a + Math.PI / 2, Math.PI); inner.add(sc); }
  torus(inner, 2.1, 0.045, b, 0, 3.3, 0, Math.PI / 2); cone(inner, 0.06, 0.5, b, 0, 4.7, 0, 8); sp(inner, 0.12, b, 0, 4.45, 0);
  const rp = [], rp2 = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; rp.push([Math.cos(a) * 2.1, 3.22, Math.sin(a) * 2.1]); } for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; rp2.push([Math.cos(a) * 1.97, 0.36, Math.sin(a) * 1.97]); }
  bulbs.add(rp, inner, 'chase', 6, 1); bulbs.add(rp2, inner, 'twinkle', 3, 1); halo(g, 0xffc060, 16, 0, 5, 0, 0.2); pool(g, 0, 0, 24, 0xffa850, 0.3);
  return out(sayAll(g), (t) => { rot.rotation.y = -t * 0.8; horses.forEach(([h, a]) => { h.position.y = 0.95 + Math.sin(t * 2.4 + a * 2) * 0.2; }); });
}
function reindeerlessHorse(col, gold) {
  const g = new THREE.Group(), m = mat(col, { roughness: 0.38, envMapIntensity: 0.8 });
  const body = cap(g, 0.13, 0.36, m); body.rotation.z = Math.PI / 2; const neck = cap(g, 0.065, 0.2, m, 0.27, 0.15, 0); neck.rotation.z = -0.55;
  const head = bx(g, 0.2, 0.1, 0.09, m, 0.41, 0.28, 0); head.rotation.z = -0.45; bx(g, 0.04, 0.3, 0.035, gold, 0.23, 0.24, 0).rotation.z = -0.55;
  const tail = cap(g, 0.03, 0.26, gold, -0.3, 0, 0); tail.rotation.z = 0.7; bx(g, 0.2, 0.04, 0.2, mat(RED, { roughness: 0.4 }), 0, 0.14, 0);
  for (const [x, z, r] of [[0.17, 0.07, 0.45], [0.17, -0.07, 0.45], [-0.17, 0.07, -0.2], [-0.17, -0.07, -0.2]]) { const l = cy(g, 0.028, 0.022, 0.26, m, x + r * 0.06, -0.2, z, 6); l.rotation.z = r; }
  return g;
}

function wheel() {
  const g = new THREE.Group(), S = 2.6, inner = new THREE.Group(); inner.scale.setScalar(S); g.add(inner);
  const WR = 2.7, HUB = 3.4, steel = mat(0xdfe6f4, { metalness: 0.8, roughness: 0.3, envMapIntensity: 1 }), steel2 = mat(0xaab4c8, { metalness: 0.7, roughness: 0.4 });
  const wheelG = new THREE.Group(); wheelG.position.y = HUB; inner.add(wheelG);
  for (const z of [-0.3, 0.3]) { torus(wheelG, WR, 0.05, steel, 0, 0, z); torus(wheelG, WR * 0.55, 0.03, steel2, 0, 0, z); for (let i = 0; i < 12; i++) { const s = cy(wheelG, 0.016, 0.016, WR * 2, steel2, 0, 0, z, 5); s.rotation.z = (i / 12) * Math.PI + Math.PI / 2; } }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, s = cy(wheelG, 0.02, 0.02, 0.6, steel2, Math.cos(a) * WR, Math.sin(a) * WR, 0, 5); s.rotation.x = Math.PI / 2; }
  const hub = cy(wheelG, 0.26, 0.26, 0.9, steel, 0, 0, 0, 16); hub.rotation.x = Math.PI / 2; sp(wheelG, 0.3, brass(), 0, 0, 0.45, 12, 10);
  const gond = [], cols = [0xe8574a, 0xf6c63a, 0x3a86ff, 0x46d37a, 0xe07bd8, 0xff9a3c];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, gg = new THREE.Group(); gg.position.set(Math.cos(a) * WR, Math.sin(a) * WR, 0); const pv = new THREE.Group(); gg.add(pv);
    bx(pv, 0.5, 0.34, 0.42, mat(cols[i % 6], { roughness: 0.45 }), 0, -0.42, 0); bx(pv, 0.52, 0.16, 0.3, glowM(0xffd080, 1.6), 0, -0.38, 0);
    const roof = cone(pv, 0.36, 0.16, mat(CREAM, { roughness: 0.5 }), 0, -0.17, 0, 4); roof.rotation.y = Math.PI / 4; roof.scale.set(1.05, 1, 0.9);
    for (const z of [-0.14, 0.14]) rod(pv, V(0, 0, z * 0.4), V(0, -0.24, z), 0.012, steel2, 4);
    wheelG.add(gg); gond.push([pv, a]); }
  const rb = [], sb = []; for (const z of [-0.3, 0.3]) for (let i = 0; i < 54; i++) { const a = (i / 54) * 6.283; rb.push([Math.cos(a) * (WR + 0.07), Math.sin(a) * (WR + 0.07), z]); }
  for (let s = 0; s < 12; s++) for (let k = 1; k < 5; k++) { const a = (s / 12) * 6.283, r = WR * (0.18 + k * 0.17); sb.push([Math.cos(a) * r, Math.sin(a) * r, 0.34]); sb.push([Math.cos(a) * r, Math.sin(a) * r, -0.34]); }
  bulbs.add(rb, wheelG, 'chase', 8, 1); bulbs.add(sb, wheelG, 'twinkle', 4, 1);
  for (const z of [-0.5, 0.5]) { const hp = V(0, HUB, z); for (const sx of [-1, 1]) { const foot = V(sx * 1.5, 0, z * 2.4); inner.add(rod(inner, hp, foot, 0.07, steel)); const ft = bx(inner, 0.4, 0.12, 0.4, mat(0x555c6a, { roughness: 0.8 }), foot.x, 0.06, foot.z); } }
  halo(g, 0xffd890, 26, 0, HUB * S, 0, 0.16); pool(g, 0, 0, 30, 0x80a0ff, 0.2);
  return out(sayAll(g), (t) => { wheelG.rotation.z = -t * 0.18; gond.forEach(([pv]) => { pv.rotation.z = t * 0.18; }); });
}

/* ---------- comfort ---------- */
function toilets() {
  const g = new THREE.Group(), body = mat(0xe8ecef, { roughness: 0.5 }), door = mat(0x2a86e0, { roughness: 0.5 });
  bx(g, 3.8, 2.6, 5.6, body, 0, 1.3, 0); bx(g, 4.0, 0.15, 5.8, mat(0x8a929c), 0, 2.67, 0);
  for (let i = 0; i < 4; i++) { bx(g, 0.8, 2.0, 0.06, door, 1.0 + 0.0, 1.1, 2.7 - i * 1.3).position.x = 1.93; }
  for (let i = 0; i < 4; i++) { const d = bx(g, 0.06, 2.0, 0.9, door, 1.93, 1.1, 2.1 - i * 1.4); }
  bx(g, 0.1, 0.5, 3.0, new THREE.MeshStandardMaterial({ map: signTex('TOILETS', '#1a4a8a'), emissive: 0xffffff, emissiveMap: signTex('TOILETS', '#1a4a8a'), emissiveIntensity: 0.4 }), 1.95, 2.35, 0);
  const lamp = sp(g, 0.16, glowM(0xfff0c0, 2.4), 2.1, 2.3, 2.6); halo(g, 0xfff0c0, 3, 2.1, 2.2, 2.6, 0.4); pool(g, 3, 0, 8, 0xfff0c0, 0.25);
  g.rotation.y = 0; g.children.forEach((c) => { c.rotation.y += 0; }); return out(sayAll(g));
}
function bench() {
  const g = new THREE.Group(), w = mat(0x7a5230, { roughness: 0.7 });
  bx(g, 1.6, 0.08, 0.45, w, 0, 0.5, 0); const bk = bx(g, 1.6, 0.4, 0.06, w, 0, 0.85, -0.22); bk.rotation.x = -0.15;
  for (const d of [-0.7, 0.7]) bx(g, 0.07, 0.5, 0.42, mat(0x222733, { metalness: 0.6 }), d, 0.25, 0);
  return out(sayAll(g));
}

export const BUILDERS = {
  candycane, tunnel, santa, reindeer, snowman, nutcracker,
  stringwarm: strings('warm'), stringmulti: strings('multi'),
  tree_s: xmasTree(4.2, 1.6, 3, false), tree_m: xmasTree(7.2, 2.6, 4, false), tree_l: xmasTree(10.5, 3.6, 5, true),
  roosterkoek: stall('roosterkoek'), boerie: stall('boerie'), hotdogs: stall('hotdogs'), burgers: stall('burgers'), coffee: stall('coffee'),
  slush: stall('slush'), icecream: stall('icecream'), koeksisters: stall('koeksisters'), candyfloss: stall('candyfloss'), craft: stall('craft'),
  chalet, postbox, grotto, gingerbread, bull, watergun, axe, stage, sleigh, carousel, wheel, toilets, bench,
};

export function buildModel(type) {
  const b = BUILDERS[type];
  try { if (b) return b(); } catch (e) { console.error('model failed', type, e); }
  const g = new THREE.Group(); bx(g, 2, 2, 2, mat(0xff00ff), 0, 1, 0); return out(g);
}
