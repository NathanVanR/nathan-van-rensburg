// The property itself: painted ground, height-field terrain, buildings, trees, the gate and the putt-putt course.
import * as THREE from 'three';
import { GRID, BELT_POLYS, BOUNDARY, LAWN, EAST_LAWN, CAR_LEVELS, BANK, BUILDINGS, ROADS, ENTRANCE, PUTT, OUTSIDE, CAR_DIVIDERS, SCALE, makeTrees, mulberry32, w } from '../engine/map.js';
import { mat, glowM, T, ctex, bx, cy, sp, cone, torus, halo, pool, sayAll, bulbs, signTex, rnd } from './kit.js';
import { tierGeo } from './models.js';

/* ---------- ground painting ---------- */
export function paintGround(site, big) {
  const WW = GRID.nx * GRID.cs, HH = GRID.nz * GRID.cs, CW = big ? 3072 : 2048, CH = Math.round((CW * HH) / WW), k = CW / WW;
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
  const P = (wx) => (wx - GRID.x0) * k, Q = (wz) => (wz - GRID.z0) * k;
  const path = (pts) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(P(p[0]), Q(p[1])) : x.moveTo(P(p[0]), Q(p[1])))); x.closePath(); };
  const fill = (pts, col) => { path(pts); x.fillStyle = col; x.fill(); };
  const R = mulberry32(5);
  x.fillStyle = '#243f22'; x.fillRect(0, 0, CW, CH);
  fill(BOUNDARY, '#3a6a30');
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${20 + R() * 30 | 0},${60 + R() * 50 | 0},${25 + R() * 20 | 0},.16)`; x.beginPath(); x.arc(R() * CW, R() * CH, 30 + R() * 90, 0, 7); x.fill(); }
  // forest floor
  for (const [poly, col] of [[BELT_POLYS[0], '#223a1e'], [BELT_POLYS[1], '#223a1e'], [BELT_POLYS[2], '#26401f']]) { fill(poly, col); }
  // lawns with mowing stripes
  const lawn = (poly, c1, c2) => { x.save(); path(poly); x.clip(); x.fillStyle = c1; x.fillRect(0, 0, CW, CH); x.fillStyle = c2; for (let i = -40; i < 160; i += 2) { x.save(); x.translate(P(-120 + i * 5), 0); x.rotate(-0.4); x.fillRect(0, -CH, 5 * k * 1.0, CH * 3); x.restore(); } x.restore(); };
  lawn(LAWN, '#4d8f3c', '#58a044'); lawn(EAST_LAWN, '#43802f', '#4c8c36');
  // tarmac: car park levels, roads
  const tar = ['#55575e', '#4d4f56', '#46484f'];
  CAR_LEVELS.forEach((lv, i) => {
    fill(lv, tar[i]);
    const nA = lv.slice(0, 5), sA = lv.slice(5).reverse();
    x.strokeStyle = 'rgba(235,235,235,.7)'; x.lineWidth = 0.18 * k;
    for (let t = 0; t <= 1.0001; t += 0.035) {
      const f = (arr) => { const s = t * 4, j = Math.min(3, Math.floor(s)), u = s - j; return [arr[j][0] + (arr[j + 1][0] - arr[j][0]) * u, arr[j][1] + (arr[j + 1][1] - arr[j][1]) * u]; };
      const a = f(nA), b = f(sA); x.beginPath(); x.moveTo(P(a[0] + (b[0] - a[0]) * 0.1), Q(a[1] + (b[1] - a[1]) * 0.1)); x.lineTo(P(a[0] + (b[0] - a[0]) * 0.9), Q(a[1] + (b[1] - a[1]) * 0.9)); x.stroke();
    }
  });
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const r of ROADS) { x.beginPath(); r.pts.forEach((p, i) => (i ? x.lineTo(P(p[0]), Q(p[1])) : x.moveTo(P(p[0]), Q(p[1])))); x.strokeStyle = r.w > 9 ? '#2f3036' : '#4a4c53'; x.lineWidth = r.w * k; x.stroke(); if (r.w > 9) { x.setLineDash([3 * k, 4 * k]); x.strokeStyle = 'rgba(240,220,120,.7)'; x.lineWidth = 0.25 * k; x.stroke(); x.setLineDash([]); } }
  // the shopping centre side is tarmac too
  fill(OUTSIDE.shops.poly, '#34353b'); fill([[...w(951, 590)], [...w(700, 725)], [...w(930, 790)], [...w(1000, 700)]], '#3a3b41');
  // the bank
  x.beginPath(); BANK.forEach((p, i) => (i ? x.lineTo(P(p[0]), Q(p[1])) : x.moveTo(P(p[0]), Q(p[1])))); x.strokeStyle = 'rgba(112,88,56,.9)'; x.lineWidth = 7 * k; x.stroke();
  for (let i = 0; i < 1400; i++) { const t = R(), j = Math.min(BANK.length - 2, Math.floor(t * (BANK.length - 1))), u = t * (BANK.length - 1) - j; const bx_ = BANK[j][0] + (BANK[j + 1][0] - BANK[j][0]) * u + (R() - 0.5) * 7, bz = BANK[j][1] + (BANK[j + 1][1] - BANK[j][1]) * u + (R() - 0.5) * 7; x.fillStyle = `rgba(${50 + R() * 40 | 0},${90 + R() * 50 | 0},${40},.6)`; x.fillRect(P(bx_), Q(bz), 2 + R() * 3, 2 + R() * 3); }
  // concrete aprons and entrance gravel
  for (const b of BUILDINGS) { x.save(); path(b.poly); x.lineWidth = 4 * k; x.strokeStyle = '#8a877f'; x.stroke(); x.restore(); fill(b.poly, '#6a675f'); }
  const g = ENTRANCE.pos; x.fillStyle = '#8a8072'; x.beginPath(); x.arc(P(g[0]), Q(g[1]), 9 * k, 0, 7); x.fill();
  fill(PUTT.poly, '#2f8a52');
  // tree shadows
  for (const t of site.trees) { const gr = x.createRadialGradient(P(t.x), Q(t.z), 0, P(t.x), Q(t.z), t.r * 1.7 * k); gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.beginPath(); x.arc(P(t.x), Q(t.z), t.r * 1.7 * k, 0, 7); x.fill(); }
  // the event boundary, a faint dashed line
  x.setLineDash([2 * k, 2 * k]); x.strokeStyle = 'rgba(255,230,140,.35)'; x.lineWidth = 0.5 * k; path(BOUNDARY); x.stroke(); x.setLineDash([]);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; return tex;
}

export function makeTerrainMesh(site, groundTex) {
  const { nx, nz, cs, x0, z0 } = GRID, N1 = nx + 1, pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), H = site.terrain.H;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = j * N1 + i; pos.set([x0 + i * cs, H[k], z0 + j * cs], k * 3); uv.set([i / nx, 1 - j / nz], k * 2); }
  const idx = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * N1 + i, b = a + 1, c = a + N1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const detail = ctex(128, 128, (c, ww, hh) => { c.fillStyle = '#888'; c.fillRect(0, 0, ww, hh); for (let i = 0; i < 5000; i++) { const v = 90 + rnd(110) | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(rnd(ww), rnd(hh), rnd(1, 3), rnd(1, 3)); } }, null, false);
  const m = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0, envMapIntensity: 0.2 });
  m.onBeforeCompile = (sh) => { sh.uniforms.detailMap = { value: detail }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D detailMap;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 0.55 + 0.9 * texture2D(detailMap, vMapUv * 300.0).g;'); };
  const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true;
  const far = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x1d3320, roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.y = -4.2; far.receiveShadow = false;
  return { mesh, far };
}

/* ---------- buildings ---------- */
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] * p[i][1] - p[i][0] * p[j][1]); return a / 2; }
export function makeBuildings(site, scene) {
  const g = new THREE.Group();
  for (const b of BUILDINGS) {
    const hs = b.poly.map((p) => site.terrain.heightAt(p[0], p[1])), top0 = Math.max(...hs), bot = Math.min(...hs) - 2, top = top0 + b.h;
    const cx = b.poly.reduce((s, p) => s + p[0], 0) / b.poly.length, cz = b.poly.reduce((s, p) => s + p[1], 0) / b.poly.length;
    const wp = [], wi = [], roofP = [], win = [], eave = [];
    b.poly.forEach((p, i) => {
      const q = b.poly[(i + 1) % b.poly.length], base = wp.length / 3;
      wp.push(p[0], bot, p[1], q[0], bot, q[1], q[0], top, q[1], p[0], top, p[1]); wi.push(base, base + 1, base + 2, base, base + 2, base + 3);
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L; let nxn = uz, nzn = -ux; if ((p[0] - cx) * nxn + (p[1] - cz) * nzn < 0) { nxn = -nxn; nzn = -nzn; }
      if (L > 5 && b.h > 3.2) { const rows = b.h > 6 ? 2 : 1, n = Math.floor(L / 3.4); for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) { const u = (k + 0.5) * (L / n), cxw = p[0] + ux * u + nxn * 0.07, czw = p[1] + uz * u + nzn * 0.07, yy = top0 + 1.8 + r * 3.0, hw = 0.6, hh = 0.55; win.push(cxw - ux * hw, yy - hh, czw - uz * hw, cxw + ux * hw, yy - hh, czw + uz * hw, cxw + ux * hw, yy + hh, czw + uz * hw, cxw - ux * hw, yy + hh, czw - uz * hw); } }
      if (b.h > 4 && L > 8) { const n = Math.floor(L / 1.6); for (let k = 0; k < n; k++) { const u = (k + 0.5) * (L / n); eave.push([p[0] + ux * u + nxn * 0.25, top + 0.15, p[1] + uz * u + nzn * 0.25]); } }
    });
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals();
    const walls = new THREE.Mesh(wg, mat(b.wall, { roughness: 0.85, side: THREE.DoubleSide })); walls.castShadow = walls.receiveShadow = true; g.add(walls);
    const apex = top + Math.min(2.6, b.h * 0.3), rp = [], ri = []; b.poly.forEach((p, i) => { const q = b.poly[(i + 1) % b.poly.length], base = rp.length / 3; rp.push(p[0], top, p[1], q[0], top, q[1], cx, apex, cz); ri.push(base, base + 1, base + 2); });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals();
    const roof = new THREE.Mesh(rg, mat(b.roof, { roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide })); roof.castShadow = roof.receiveShadow = true; g.add(roof);
    if (win.length) { const wgm = new THREE.BufferGeometry(); wgm.setAttribute('position', new THREE.Float32BufferAttribute(win, 3)); const wi2 = []; for (let i = 0; i < win.length / 12; i++) wi2.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); wgm.setIndex(wi2); g.add(new THREE.Mesh(wgm, new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.78, 0.45).multiplyScalar(1.15), side: THREE.DoubleSide }))); }
    if (eave.length) bulbs.add(eave, g, 'warm', 2, 1.2);
  }
  // shops across the boundary
  { const pl = OUTSIDE.shops.poly, hs = pl.map((p) => site.terrain.heightAt(p[0], p[1])), bot = Math.min(...hs) - 2, top = Math.max(...hs) + 9, wp = [], wi = [], cx = pl.reduce((s, p) => s + p[0], 0) / pl.length, cz = pl.reduce((s, p) => s + p[1], 0) / pl.length;
    pl.forEach((p, i) => { const q = pl[(i + 1) % pl.length], b = wp.length / 3; wp.push(p[0], bot, p[1], q[0], bot, q[1], q[0], top, q[1], p[0], top, p[1]); wi.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals(); const m = new THREE.Mesh(wg, mat(0xb8b6b0, { roughness: 0.8, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; g.add(m);
    const rf = new THREE.Shape(pl.map((p) => new THREE.Vector2(p[0], -p[1]))), rg = new THREE.ShapeGeometry(rf); rg.rotateX(-Math.PI / 2); const roof = new THREE.Mesh(rg, mat(0x5a606c, { roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide })); roof.position.y = top + 0.05; g.add(roof);
    const sp_ = []; for (let i = 0; i < 26; i++) { const u = i / 25, a = pl[1], b = pl[3]; sp_.push([a[0] + (b[0] - a[0]) * u, top0(site, a, b, u) + 0.1, a[1] + (b[1] - a[1]) * u]); } bulbs.add(sp_, g, 'warm', 1, 1.6); }
  // houses along the west for context
  const hr = mulberry32(21);
  for (let i = 0; i < 26; i++) { const x = (-228 + hr() * 30) * SCALE, z = (-170 + hr() * 150) * SCALE, h = 3 + hr() * 1.5, wd = 8 + hr() * 5, dp = 8 + hr() * 4, y = site.terrain.heightAt(x, z);
    const bd = bx(g, wd, h, dp, mat(0xdcd2bf, { roughness: 0.9 }), x, y + h / 2 - 0.5, z); bd.castShadow = true; const rf = new THREE.Mesh(new THREE.CylinderGeometry(0, 1, 1, 4).rotateY(Math.PI / 4), mat(hr() < 0.5 ? 0x8a3a2a : 0x555a60, { roughness: 0.7 })); rf.scale.set(wd * 0.8, 2.2, dp * 0.8); rf.position.set(x, y + h + 0.6, z); rf.castShadow = true; g.add(rf);
    if (hr() < 0.7) bx(g, 1.4, 1, 0.1, glowM(0xffc070, 0.9), x - wd / 2 - 0.06, y + 1.8, z).rotation.y = Math.PI / 2; }
  scene.add(g); return g;
}
const top0 = (site, a, b, t) => site.terrain.heightAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) + 9;

/* ---------- trees ---------- */
export function makeTrees3D(site, scene) {
  const T_ = site.trees, pines = T_.filter((t) => t.kind === 'pine'), broads = T_.filter((t) => t.kind === 'broad');
  const fol = mat(0xffffff, { map: T.foliage, bumpMap: T.foliage, bumpScale: 1.5, roughness: 0.95, envMapIntensity: 0.2 }), leaf = mat(0xffffff, { map: T.leaves, roughness: 0.95, envMapIntensity: 0.2 }), bark = mat(0x4a3220, { roughness: 1 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
  const tiers = [0, 1, 2].map((i) => new THREE.InstancedMesh(tierGeo(1, 1, i * 2.3), fol, Math.max(1, pines.length)));
  const trunkP = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.13, 1, 7), bark, Math.max(1, pines.length + broads.length));
  const crowns = [0, 1].map(() => new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), leaf, Math.max(1, broads.length)));
  pines.forEach((t, k) => { const y = site.terrain.heightAt(t.x, t.z); q.setFromAxisAngle(up, rnd(6.28));
    for (let j = 0; j < 3; j++) { const rr = t.r * (1.15 - j * 0.28), hh = t.h * 0.46; m4.compose(v.set(t.x, y + t.h * (0.14 + j * 0.2) + hh / 2, t.z), q, s.set(rr, hh, rr)); tiers[j].setMatrixAt(k, m4); }
    m4.compose(v.set(t.x, y + t.h * 0.15, t.z), q, s.set(t.r, t.h * 0.3, t.r)); trunkP.setMatrixAt(k, m4); });
  broads.forEach((t, k) => { const y = site.terrain.heightAt(t.x, t.z); q.setFromAxisAngle(up, rnd(6.28)); const ci = pines.length + k;
    m4.compose(v.set(t.x, y + t.h * 0.25, t.z), q, s.set(t.r * 0.55, t.h * 0.5, t.r * 0.55)); trunkP.setMatrixAt(ci, m4);
    m4.compose(v.set(t.x, y + t.h * 0.62, t.z), q, s.set(t.r * 1.05, t.h * 0.34, t.r * 1.05)); crowns[0].setMatrixAt(k, m4);
    m4.compose(v.set(t.x + t.r * 0.35, y + t.h * 0.78, t.z - t.r * 0.2), q, s.set(t.r * 0.75, t.h * 0.26, t.r * 0.75)); crowns[1].setMatrixAt(k, m4); });
  for (const im of [...tiers, trunkP, ...crowns]) { im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }
  tiers.forEach((t) => { t.count = pines.length; }); crowns.forEach((c) => { c.count = broads.length; }); trunkP.count = pines.length + broads.length;
}

/* ---------- gate and putt-putt ---------- */
export function makeGate(site, scene) {
  const g = new THREE.Group(), [gx, gz] = ENTRANCE.pos, y = site.terrain.heightAt(gx, gz); g.position.set(gx + 3, y, gz + 1); g.rotation.y = -0.15;
  const red = mat(0xc8321f, { roughness: 0.5 }), cream = mat(0xf4ecd8, { roughness: 0.5 }), Wd = 12;
  for (const d of [-1, 1]) { const pil = new THREE.Group(); pil.position.x = d * (Wd / 2); for (let i = 0; i < 12; i++) cy(pil, 0.42, 0.42, 0.7, i % 2 ? cream : red, 0, 0.35 + i * 0.7, 0, 16); sp(pil, 0.62, mat(0xffffff, { roughness: 0.4 }), 0, 8.7, 0, 16, 12); bx(pil, 1.4, 0.4, 1.4, mat(0xcfc3a8), 0, 0.2, 0); g.add(pil); }
  const cvs = ctex(1024, 256, (c, ww, hh) => { const gr = c.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#d63a26'); gr.addColorStop(1, '#a82414'); c.fillStyle = gr; c.fillRect(0, 0, ww, hh); c.strokeStyle = '#f6c63a'; c.lineWidth = 14; c.strokeRect(12, 12, ww - 24, hh - 24); c.strokeStyle = '#ffe69a'; c.lineWidth = 3; c.strokeRect(30, 30, ww - 60, hh - 60); c.fillStyle = '#fff'; c.font = 'bold 130px Georgia,serif'; c.textAlign = 'center'; c.fillText('LIGGIEfees', ww / 2, 150); c.fillStyle = '#ffe69a'; c.font = 'bold 46px Georgia,serif'; c.fillText('N E W C A S T L E', ww / 2, 215); });
  const bm = new THREE.MeshStandardMaterial({ map: cvs, emissive: 0xffffff, emissiveMap: cvs, emissiveIntensity: 0.35, roughness: 0.6 });
  const bn = new THREE.Mesh(new THREE.BoxGeometry(Wd, 3, 0.4), [red, red, red, red, bm, bm]); bn.position.y = 8.3; g.add(bn);
  const gp = []; for (let i = 0; i < 40; i++) { const u = i / 39; gp.push([-Wd / 2 + u * Wd, 9.95 + Math.sin(u * Math.PI) * 0.2, 0.25]); gp.push([-Wd / 2 + u * Wd, 6.55 - Math.sin(u * Math.PI) * 0.3, 0.25]); } bulbs.add(gp, g, 'chase', 5, 1.3);
  halo(g, 0xffcf80, 24, 0, 8.3, 1.5, 0.22); pool(g, 0, 3, 22, 0xffb868, 0.35); sayAll(g); scene.add(g); return g;
}

export function makePutt(site, scene) {
  const g = new THREE.Group(), pl = PUTT.poly, cx = pl.reduce((s, p) => s + p[0], 0) / 4, cz = pl.reduce((s, p) => s + p[1], 0) / 4; g.position.set(cx, site.terrain.heightAt(cx, cz) + 0.05, cz);
  const wood = mat(0x7a5230, { roughness: 0.7 }), felt = mat(0x2f9a56, { roughness: 1 }), R = mulberry32(8);
  const lw = 36, ld = 42; // course footprint
  bx(g, lw, 0.1, ld, mat(0x39a860, { roughness: 1 }), 0, 0, 0);
  const walls = [[0, -ld / 2, lw, 0.5], [0, ld / 2, lw, 0.5], [-lw / 2, 0, 0.5, ld], [lw / 2, 0, 0.5, ld]]; for (const [x, z, a, b] of walls) bx(g, a, 0.5, b, wood, x, 0.25, z);
  for (let r = 0; r < 4; r++) { const z = -ld / 2 + 6 + r * 9; for (let k = 0; k < 2; k++) { const len = 22 + R() * 8, off = (r % 2 ? 1 : -1) * (lw / 2 - len / 2 - 2); bx(g, len, 0.45, 0.4, wood, off + (k ? 0 : 0), 0.22, z + k * 3.5); } }
  for (let i = 0; i < 6; i++) { const x = -lw / 2 + 6 + R() * (lw - 12), z = -ld / 2 + 5 + R() * (ld - 10); cy(g, 0.6, 0.6, 0.06, mat(0x15151a), x, 0.1, z, 14); cy(g, 0.03, 0.03, 2.4, mat(0xf4f0e8), x + 0.6, 1.2, z, 6); bx(g, 0.9, 0.5, 0.04, mat([0xe8402a, 0xffd040, 0x2a86e0][i % 3]), x + 1.05, 2.1, z); }
  const lh = cone(g, 1.1, 5, mat(0xf4f0e8, { roughness: 0.5 }), -10, 2.5, -8, 12); cy(g, 0.4, 0.4, 0.5, glowM(0xffe080, 2.2), -10, 5.2, -8, 8); const wm = cy(g, 0.15, 0.2, 3.6, mat(0xd8d0c0), 9, 1.8, 6, 8);
  const blades = new THREE.Group(); blades.position.set(9, 3.4, 6.4); g.add(blades); for (let i = 0; i < 4; i++) { const b = bx(blades, 0.3, 2.2, 0.06, mat(0xc8321f), 0, 0, 0); b.rotation.z = (i * Math.PI) / 2; b.position.set(Math.sin((i * Math.PI) / 2) * -1.1, Math.cos((i * Math.PI) / 2) * 1.1, 0); b.rotation.z = (i * Math.PI) / 2; }
  const bp = []; for (let i = 0; i < 60; i++) { const u = i / 59; bp.push([-lw / 2 + u * lw, 2.5 - Math.sin(u * Math.PI * 6) * 0.2, ld / 2 + 0.2]); bp.push([-lw / 2 + u * lw, 2.5 - Math.sin(u * Math.PI * 6) * 0.2, -ld / 2 - 0.2]); }
  for (const x of [-lw / 2, -lw / 4, 0, lw / 4, lw / 2]) for (const z of [-ld / 2 - 0.2, ld / 2 + 0.2]) cy(g, 0.06, 0.06, 2.6, mat(0x2a2f38), x, 1.3, z, 6);
  bulbs.add(bp, g, 'chase', 3, 1.1);
  const sign = bx(g, 7, 1.6, 0.15, new THREE.MeshStandardMaterial({ map: signTex('PUTT-PUTT', '#1a5a3a', '#fff', 512, 128), emissive: 0xffffff, emissiveMap: signTex('PUTT-PUTT', '#1a5a3a', '#fff', 512, 128), emissiveIntensity: 0.3 }), 0, 3.6, ld / 2 + 1.0); cy(g, 0.12, 0.12, 3.2, mat(0x2a2f38), -3, 1.6, ld / 2 + 1.0, 6); cy(g, 0.12, 0.12, 3.2, mat(0x2a2f38), 3, 1.6, ld / 2 + 1.0, 6);
  pool(g, 0, 0, 80, 0x80ffb0, 0.18); sayAll(g);
  g.scale.set(SCALE, 1, SCALE); // the course shrinks with the map
  const fan = (t) => { blades.rotation.z = t * 1.2; };
  scene.add(g); return { group: g, tick: fan };
}
