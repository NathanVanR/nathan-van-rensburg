// Guests: they walk in from the gate, stroll between the attractions you built, and head home.
// Where they walk is worked out in engine/walkers.js; this file says where they want to go and draws them.
import * as THREE from 'three';
import { ENTRANCE, PUTT, SCALE } from '../engine/map.js';
import { occupiedSet, centreOf, dims } from '../engine/game.js';
import { ITEM } from '../engine/catalog.js';
import { mat, rnd, glowM } from './kit.js';
import { createNav, createRoutine, newWalker } from '../engine/walkers.js';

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
    guests.push({ ...newWalker(), sc: kid ? 0.7 : rnd(0.92, 1.06),
      coat: COAT[(Math.random() * COAT.length) | 0], skin: SKIN[(Math.random() * SKIN.length) | 0], hat: HATC[(Math.random() * HATC.length) | 0], pants: PANTS[(Math.random() * PANTS.length) | 0], wand: Math.random() < 0.4 ? WAND[(Math.random() * WAND.length) | 0] : null });
    const g = guests[i];
    parts.torso.setColorAt(i, g.coat); parts.armL.setColorAt(i, g.coat); parts.armR.setColorAt(i, g.coat); parts.head.setColorAt(i, g.skin); parts.hat.setColorAt(i, g.hat); parts.pom.setColorAt(i, new THREE.Color(1, 1, 1)); parts.legL.setColorAt(i, g.pants); parts.legR.setColorAt(i, g.pants);
    const w = g.wand || [0, 0, 0]; wand.setColorAt(i, new THREE.Color(w[0] * 4, w[1] * 4, w[2] * 4));
  }

  let routine = null, count = 0;

  function setItems(list, state) {
    const occ = occupiedSet(site, state), walk = new Uint8Array(nx * nz);
    for (let k = 0; k < nx * nz; k++) walk[k] = (site.ground[k] === 1 || (site.ground[k] === 3 && site.slope[k] < 0.8)) && !occ.has(k) ? 1 : 0;
    const pois = [];
    for (const it of state.items) {
      const def = ITEM[it.type], [cx, cz] = centreOf(site, it.type, it.ix, it.iz, it.rot), dm = dims(it.type, it.rot);
      const fw = (it.rot % 4) === 0 ? [0, 1] : (it.rot % 4) === 1 ? [1, 0] : (it.rot % 4) === 2 ? [0, -1] : [-1, 0], reach = (Math.abs(fw[0]) ? dm.w : dm.d) + 0.2; // metres from centre to front edge
      const dist = reach * cs * 0.5 + 2.2;
      if (def.cat === 'services' && def.id === 'bench') continue;
      pois.push({ x: cx + fw[0] * dist, z: cz + fw[1] * dist, face: [cx, cz], w: WEIGHT[def.cat] || 1, dwell: def.cat === 'food' ? [8, 16] : def.cat === 'stage' ? [20, 40] : [5, 12] });
    }
    const pc = PUTT.poly.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]); pois.push({ x: pc[0], z: pc[1] + 24 * SCALE, face: pc, w: 2, dwell: [8, 18] });
    pois.push({ x: -40 * SCALE, z: 30 * SCALE, w: 0.8, dwell: [4, 8] }, { x: 60 * SCALE, z: -110 * SCALE, w: 0.5, dwell: [3, 6] });
    const nav = createNav({ walk, nx, nz, x0: site.x0, z0: site.z0, cs });
    routine = createRoutine(nav, pois, { x: ENTRANCE.pos[0] + 2, z: ENTRANCE.pos[1] - 6, w: 0, dwell: [0, 0] });
    for (const g of guests) routine.replan(g);
  }
  const hOf = (x, z) => site.terrain.heightAt(x, z);
  const M = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()], vv = new THREE.Vector3(), qq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), ax = new THREE.Vector3(1, 0, 0), ay = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();
  const [Mg, Mp, Mo, Mq] = M;
  const limb = (im, i, px, py, sw) => { Mp.compose(vv.set(px, py, 0), qq.setFromAxisAngle(ax, sw), one); Mo.multiplyMatrices(Mg, Mp); im.setMatrixAt(i, Mo); };

  function update(t, dt) {
    if (!routine) return;
    for (let i = 0; i < count; i++) {
      const g = guests[i];
      routine.step(g, dt);
      const moving = g.state === 'walk' || g.state === 'leaving';
      const s = g.sc * g.fade, ph = t * g.sp * 6.5 + i, swing = moving ? Math.sin(ph) * 0.55 : 0, bob = moving ? Math.abs(Math.sin(ph)) * 0.025 : 0, y = hOf(g.x, g.z);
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
