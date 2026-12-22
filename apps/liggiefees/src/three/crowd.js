// Guests: they walk in from the gate, stroll between the attractions you built, and head home.
// Walking uses a distance field per destination (breadth-first over the 2 m grid), so they go around buildings, trees and rides.
import * as THREE from 'three';
import { ENTRANCE, PUTT } from '../engine/map.js';
import { occupiedSet, centreOf, dims } from '../engine/game.js';
import { ITEM } from '../engine/catalog.js';
import { mat, rnd, glowM } from './kit.js';

const WEIGHT = { food: 2.2, market: 1.6, fun: 2.5, stage: 3.2, dream: 3, lights: 1.1, trees: 1.5, services: 0.4 };
const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0x5c3a1e].map((c) => new THREE.Color(c));
const COAT = [0xe8574a, 0x3a86ff, 0xf6c63a, 0x46d37a, 0xe07bd8, 0xf4f0e8, 0xff9a3c, 0x2ac0c0, 0x7a5ae0, 0x2a2f4a].map((c) => new THREE.Color(c));
const HATC = [0xd02c2c, 0x1f8a3c, 0xf4f0e8, 0xd02c2c].map((c) => new THREE.Color(c));
const PANTS = [0x2a3350, 0x3a3a3a, 0x4a3a2a, 0x1f2a40].map((c) => new THREE.Color(c));
const WAND = [[1, 0.2, 0.2], [0.3, 1, 0.4], [0.3, 0.6, 1], [1, 0.8, 0.2], [1, 0.4, 1]];
const MAX = 170;

export function createCrowd(scene, site) {
  const { nx, nz, cs } = site;
  const parts = {};
  const part = (key, geo, material, tint = true) => { const m = new THREE.InstancedMesh(geo, material, MAX); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); parts[key] = m; return m; };
  const gm = () => mat(0xffffff, { roughness: 0.85 });
  const torsoG = new THREE.CapsuleGeometry(0.13, 0.3, 4, 10); torsoG.scale(1, 1, 0.8); torsoG.translate(0, 0.82, 0);
  const headG = new THREE.SphereGeometry(0.105, 14, 10); headG.translate(0, 1.21, 0);
  const hatG = new THREE.ConeGeometry(0.1, 0.24, 10); hatG.rotateZ(0.18); hatG.translate(0, 1.4, 0);
  const pomG = new THREE.SphereGeometry(0.035, 8, 6); pomG.translate(0.045, 1.53, 0);
  const legG = new THREE.CylinderGeometry(0.056, 0.046, 0.56, 8); legG.translate(0, -0.28, 0);
  const armG = new THREE.CapsuleGeometry(0.04, 0.3, 3, 6); armG.translate(0, -0.2, 0);
  const wandG = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6); wandG.translate(0, -0.1, 0);
  part('torso', torsoG, gm()); part('head', headG, gm()); part('hat', hatG, gm()); part('pom', pomG, mat(0xffffff)); part('legL', legG, gm()); part('legR', legG, gm()); part('armL', armG, gm()); part('armR', armG, gm());
  const wand = new THREE.InstancedMesh(wandG, new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX); wand.frustumCulled = false; wand.count = 0; scene.add(wand);

  const guests = [];
  for (let i = 0; i < MAX; i++) {
    const kid = Math.random() < 0.28;
    guests.push({ x: 0, z: 0, h: 0, sp: rnd(1.0, 1.5), sc: kid ? 0.7 : rnd(0.92, 1.06), state: 'walk', poi: null, dwell: 0, left: 0, ph: rnd(60), off: [rnd(-1.5, 1.5), rnd(-1.5, 1.5)],
      coat: COAT[(Math.random() * COAT.length) | 0], skin: SKIN[(Math.random() * SKIN.length) | 0], hat: HATC[(Math.random() * HATC.length) | 0], pants: PANTS[(Math.random() * PANTS.length) | 0], wand: Math.random() < 0.4 ? WAND[(Math.random() * WAND.length) | 0] : null });
    const g = guests[i];
    parts.torso.setColorAt(i, g.coat); parts.armL.setColorAt(i, g.coat); parts.armR.setColorAt(i, g.coat); parts.head.setColorAt(i, g.skin); parts.hat.setColorAt(i, g.hat); parts.pom.setColorAt(i, new THREE.Color(1, 1, 1)); parts.legL.setColorAt(i, g.pants); parts.legR.setColorAt(i, g.pants);
    const w = g.wand || [0, 0, 0]; wand.setColorAt(i, new THREE.Color(w[0] * 4, w[1] * 4, w[2] * 4));
  }

  let walk = new Uint8Array(nx * nz), pois = [], fields = new Map(), count = 0, items = [];
  const cellOf = (x, z) => [Math.floor((x - site.x0) / cs), Math.floor((z - site.z0) / cs)];
  const kOf = (i, j) => j * nx + i;
  function nearestWalk(i, j) { for (let r = 0; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < nx && b < nz && walk[kOf(a, b)]) return [a, b]; } return [i, j]; }
  function field(poi) {
    if (fields.has(poi.key)) return fields.get(poi.key);
    const d = new Float32Array(nx * nz).fill(1e9), q = new Int32Array(nx * nz); let h = 0, t = 0; const [ci, cj] = nearestWalk(...cellOf(poi.x, poi.z)); d[kOf(ci, cj)] = 0; q[t++] = kOf(ci, cj);
    while (h < t) { const k = q[h++], i = k % nx, j = (k / nx) | 0, nd = d[k] + 1; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const kk = kOf(a, b); if (!walk[kk] || d[kk] <= nd) continue; if (di && dj && (!walk[kOf(i + di, j)] || !walk[kOf(i, j + dj)])) continue; d[kk] = nd; q[t++] = kk; } }
    fields.set(poi.key, d); return d;
  }

  function setItems(list, state) {
    items = list;
    const occ = occupiedSet(site, state);
    walk = new Uint8Array(nx * nz);
    for (let k = 0; k < nx * nz; k++) walk[k] = (site.ground[k] === 1 || (site.ground[k] === 3 && site.slope[k] < 0.8)) && !occ.has(k) ? 1 : 0;
    fields = new Map(); pois = [];
    for (const it of state.items) {
      const def = ITEM[it.type], [cx, cz] = centreOf(site, it.type, it.ix, it.iz, it.rot), dm = dims(it.type, it.rot);
      const fw = (it.rot % 4) === 0 ? [0, 1] : (it.rot % 4) === 1 ? [1, 0] : (it.rot % 4) === 2 ? [0, -1] : [-1, 0], reach = (Math.abs(fw[0]) ? dm.w : dm.d) + 0.2; // metres from centre to front edge
      const dist = reach * cs * 0.5 + 2.2;
      if (def.cat === 'services' && def.id === 'bench') continue;
      pois.push({ key: 'i' + it.uid, x: cx + fw[0] * dist, z: cz + fw[1] * dist, w: WEIGHT[def.cat] || 1, dwell: def.cat === 'food' ? [8, 16] : def.cat === 'stage' ? [20, 40] : [5, 12] });
    }
    const pc = PUTT.poly.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]); pois.push({ key: 'putt', x: pc[0], z: pc[1] + 24, w: 2, dwell: [8, 18] });
    pois.push({ key: 'lawn', x: -40, z: 30, w: 0.8, dwell: [4, 8] }, { key: 'church', x: 60, z: -110, w: 0.5, dwell: [3, 6] });
    pois.exit = { key: 'exit', x: ENTRANCE.pos[0] + 2, z: ENTRANCE.pos[1] - 6, w: 0, dwell: [0, 0] };
    for (const g of guests) { if (g.poi && g.poi.key !== 'exit' && !pois.some((p) => p.key === g.poi.key)) g.poi = null; }
  }
  const pick = () => { let s = 0; for (const p of pois) s += p.w; let r = Math.random() * s; for (const p of pois) { r -= p.w; if (r <= 0) return p; } return pois[0]; };
  function spawn(g, scatter) {
    if (scatter && pois.length) { const p = pois[(Math.random() * pois.length) | 0]; const [i, j] = nearestWalk(...cellOf(p.x + rnd(-6, 6), p.z + rnd(-6, 6))); const [x, z] = site.cellCentre(i, j); g.x = x; g.z = z; }
    else { g.x = ENTRANCE.pos[0] + rnd(-2, 2) + 2; g.z = ENTRANCE.pos[1] + rnd(-2, 2) - 3; }
    g.left = 2 + ((Math.random() * 4) | 0); g.poi = pick(); g.state = 'walk';
  }
  const hOf = (x, z) => site.terrain.heightAt(x, z);
  const M = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()], vv = new THREE.Vector3(), qq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), ax = new THREE.Vector3(1, 0, 0), ay = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();
  const [Mg, Mp, Mo, Mq] = M;
  const limb = (im, i, px, py, sw) => { Mp.compose(vv.set(px, py, 0), qq.setFromAxisAngle(ax, sw), one); Mo.multiplyMatrices(Mg, Mp); im.setMatrixAt(i, Mo); };
  let inited = false;

  function update(t, dt) {
    if (!pois.length) return;
    if (!inited) { inited = true; guests.forEach((g, i) => spawn(g, i % 3 !== 0)); }
    for (let i = 0; i < count; i++) {
      const g = guests[i]; let moving = 0;
      if (!g.poi) spawn(g, false);
      if (g.state === 'dwell') { g.dwell -= dt; if (g.dwell <= 0) { g.left--; g.poi = g.left > 0 ? pick() : pois.exit; g.state = 'walk'; } }
      else {
        const d = field(g.poi), [ci, cj] = cellOf(g.x, g.z); let best = d[kOf(Math.max(0, Math.min(nx - 1, ci)), Math.max(0, Math.min(nz - 1, cj)))] ?? 1e9, bi = ci, bj = cj;
        if (best >= 1e9) { if (!walk[kOf(Math.max(0, Math.min(nx - 1, ci)), Math.max(0, Math.min(nz - 1, cj)))]) { const [a, b] = nearestWalk(ci, cj); const [x, z] = site.cellCentre(a, b); g.x = x; g.z = z; } }
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = ci + di, b = cj + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const v = d[kOf(a, b)]; if (v < best) { best = v; bi = a; bj = b; } }
        const [tx0, tz0] = site.cellCentre(bi, bj), tx = tx0 + g.off[0] * 0.3, tz = tz0 + g.off[1] * 0.3, dx = tx - g.x, dz = tz - g.z, L = Math.hypot(dx, dz) || 1;
        if (best <= 1 || (best >= 1e9 && L < 0.5)) { if (g.poi === pois.exit) { spawn(g, false); } else { g.state = 'dwell'; g.dwell = rnd(g.poi.dwell[0], g.poi.dwell[1]); } }
        else { const st = Math.min(L, g.sp * dt); g.x += (dx / L) * st; g.z += (dz / L) * st; const target = Math.atan2(dx, dz); let dh = target - g.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); g.h += dh * Math.min(1, dt * 6); moving = 1; }
      }
      const s = g.sc, ph = t * g.sp * 6.5 + i, swing = moving ? Math.sin(ph) * 0.55 : 0, bob = moving ? Math.abs(Math.sin(ph)) * 0.025 : 0, y = hOf(g.x, g.z);
      Mg.compose(vv.set(g.x, y + bob * s, g.z), qq.setFromAxisAngle(ay, g.h), sc.set(s, s, s));
      parts.torso.setMatrixAt(i, Mg); parts.head.setMatrixAt(i, Mg); parts.hat.setMatrixAt(i, Mg); parts.pom.setMatrixAt(i, Mg);
      limb(parts.legL, i, -0.075, 0.56, swing); limb(parts.legR, i, 0.075, 0.56, -swing); limb(parts.armL, i, -0.19, 1.02, moving ? -swing * 0.9 : 0);
      if (g.wand) { limb(parts.armR, i, 0.19, 1.02, -1.2 + Math.sin(t * 3 + i) * 0.3); Mq.multiplyMatrices(Mo, new THREE.Matrix4().makeTranslation(0, -0.36, 0.03)); wand.setMatrixAt(i, Mq); }
      else { limb(parts.armR, i, 0.19, 1.02, moving ? swing * 0.9 : 0); Mq.makeScale(0, 0, 0); wand.setMatrixAt(i, Mq); }
    }
    for (const k in parts) parts[k].instanceMatrix.needsUpdate = true; wand.instanceMatrix.needsUpdate = true;
  }
  function setCount(n) { count = Math.min(MAX, Math.max(0, n)); for (const k in parts) parts[k].count = count; wand.count = count; }
  return { setItems, setCount, update, get count() { return count; } };
}
