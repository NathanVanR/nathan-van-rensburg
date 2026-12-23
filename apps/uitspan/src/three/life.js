// People, animals and smoke. People are drawn exactly where the simulation says they are, as little figures with
// stiff limbs that swing: walking, chopping, hoeing, hammering, herding.
import * as THREE from 'three';
import { heightAt, NODES, nodePos, cellAt, GROUND, N } from '../engine/map.js';
import { centreOf, isWinter, MAX_PEOPLE } from '../engine/sim.js';
import { BLD } from '../engine/data.js';
import { beastGeo } from './models.js';
import { SOLID, ctex, rnd } from './kit.js';

const c = (a) => a.map((h) => new THREE.Color(h));
const SKIN = c([0xe8b98f, 0xd9a273, 0xc98d5f]), SHIRT = c([0xd8cdb4, 0x8c6a48, 0x6d7a5a, 0x9a5a40, 0x5a6b7a, 0xb59a6a]), DRESS = c([0x7a4a52, 0x4f6478, 0x8a7448, 0x5f7258, 0x6a5470, 0x9a6a4a]), PANTS = c([0x5a4632, 0x6e5a40, 0x4a4238]), HAT = c([0x6b4d30, 0x8a6a42, 0x54402c]), KAPPIE = new THREE.Color(0xf0e8d8);
// Neighbours: short dark hair instead of hats, bare legs, and blankets or leather skirts.
const SKIN2 = c([0xa06a48, 0x8a5a3c, 0xb07852]), HAIR = new THREE.Color(0x1f1a18), WRAP = [null, c([0xc8683a, 0xd8a050, 0xb0503c]), c([0xa84a34, 0xc9a06a, 0x6a6a80])], HIDE = c([0x6a4a34, 0x7a563a, 0x58402e]);
const LOAD = { timber: 0x8a6440, reeds: 0xc9b060, stone: 0x98928a, clay: 0xb0653f, coal: 0x2a292c, maize: 0xe2b93c, veg: 0xd9772f, wheat: 0xd8b860, fruit: 0xe8a060, meat: 0x9a3f32, hides: 0x8a5a34, wool: 0xefe8d8, eggs: 0xefe0c4, dairy: 0xf4efe0, tools: 0x55565c, cloth: 0x4f6478, leather: 0x7c4a2a, brandy: 0xb8703a, beer: 0xc98a30, bread: 0xe6d3a8, meal: 0xeadfb4, carts: 0x7a5533, iron: 0x55565c, coffee: 0x4a3020 };
const loadCol = Object.fromEntries(Object.entries(LOAD).map(([k, v]) => [k, new THREE.Color(v)]));

export function makePeople(scene) {
  const MAX = MAX_PEOPLE + 24, parts = {}, white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const part = (k, geo, m = white) => { const im = new THREE.InstancedMesh(geo, m, MAX); im.castShadow = true; im.frustumCulled = false; im.count = 0; scene.add(im); im.setColorAt(0, KAPPIE); parts[k] = im; };
  const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const torso = new THREE.CapsuleGeometry(0.17, 0.36, 4, 10); torso.scale(1, 1, 0.8); part('torso', at(torso, 0, 1.02, 0)); part('head', at(new THREE.SphereGeometry(0.14, 12, 9), 0, 1.5, 0));
  const brim = new THREE.CylinderGeometry(0.27, 0.28, 0.035, 14); part('brim', at(brim, 0, 1.59, 0)); part('crown', at(new THREE.CylinderGeometry(0.12, 0.15, 0.17, 10), 0, 1.68, 0));
  const kap = new THREE.SphereGeometry(0.185, 12, 8, 0, 6.3, 0, 1.75); kap.rotateX(-0.55); part('kappie', at(kap, 0, 1.52, -0.02)); part('skirt', at(new THREE.ConeGeometry(0.36, 0.85, 12, 1, true), 0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide }));
  const leg = () => at(new THREE.CylinderGeometry(0.075, 0.06, 0.74, 7), 0, -0.37, 0), arm = () => at(new THREE.CapsuleGeometry(0.052, 0.4, 3, 6), 0, -0.24, 0); part('legL', leg()); part('legR', leg()); part('armL', arm()); part('armR', arm());
  part('shaft', at(new THREE.CylinderGeometry(0.02, 0.024, 0.95, 5), 0, -0.1, 0)); const hd = new THREE.BoxGeometry(0.34, 0.1, 0.07); part('blade', at(hd, 0.06, 0.36, 0)); part('load', at(new THREE.DodecahedronGeometry(0.22, 0), 0, 1.42, -0.2));
  const G = new THREE.Matrix4(), L = new THREE.Matrix4(), O = new THREE.Matrix4(), H = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), s3 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  const limb = (k, i, x, y, a) => { L.compose(v.set(x, y, 0), q.setFromAxisAngle(X, a), one); O.multiplyMatrices(G, L); parts[k].setMatrixAt(i, O); };
  const wood = new THREE.Color(0x8a6440), iron = new THREE.Color(0x55565c), gun = new THREE.Color(0x3a3028);
  return {
    update(ppl, t, moving) {
      const n = Math.min(MAX, ppl.length); for (const k in parts) parts[k].count = n;
      for (let i = 0; i < n; i++) {
        const p = ppl[i], a = moving ? p.act : 'idle', ph = t * 8.5 + p.id * 1.7, walk = a === 'walk', sw = walk ? Math.sin(ph) * 0.6 : 0, k = 0.92 + (p.id % 7) * 0.025, beat = (t * 1.5 + p.id * 0.37) % 1, hit = beat < 0.65 ? -0.5 - 2 * Math.sin((beat / 0.65) * 1.57) : -2.5 + 2 * ((beat - 0.65) / 0.35);
        const busy = a === 'beat' || a === 'chop' || a === 'mine' || a === 'hammer' || a === 'build', dig = a === 'hoe' || a === 'dig', wave = a === 'wave', lean = dig ? 0.35 : busy ? 0.12 + (beat > 0.65 ? 0.12 : 0) : 0;
        q.setFromAxisAngle(Y, p.h); if (lean) q.multiply(new THREE.Quaternion().setFromAxisAngle(X, lean)); G.compose(v.set(p.x, heightAt(p.x, p.z) + (walk ? Math.abs(Math.sin(ph)) * 0.05 : 0), p.z), q, s3.setScalar(k));
        for (const m of ['torso', 'head']) parts[m].setMatrixAt(i, G); for (const m of ['brim', 'crown']) parts[m].setMatrixAt(i, p.f || p.look ? Z : G); parts.kappie.setMatrixAt(i, p.f || p.look ? G : Z); parts.skirt.setMatrixAt(i, p.f ? G : Z);
        limb('legL', i, -0.09, 0.74, sw); limb('legR', i, 0.09, 0.74, -sw);
        const hoe = -0.9 + Math.sin(t * 5 + p.id) * 0.35, held = busy ? hit : dig ? hoe : wave ? -2.6 + Math.sin(t * 9 + p.id) * 0.5 : a === 'aim' ? -1.45 : a === 'herd' ? -0.7 : p.carry ? -2.5 : sw * 0.9;
        limb('armL', i, -0.24, 1.26, busy ? hit * 0.85 : dig ? hoe - 0.2 : wave ? -2.6 + Math.cos(t * 9 + p.id) * 0.5 : a === 'aim' ? -1.3 : p.carry ? -2.5 : -sw * 0.9 + (a === 'idle' ? Math.sin(t * 1.3 + p.id) * 0.08 : 0)); limb('armR', i, 0.24, 1.26, held);
        const tool = busy || dig || a === 'aim' || a === 'herd';
        if (tool) { H.compose(v.set(-0.05, -0.5, 0.18), q.setFromAxisAngle(X, a === 'herd' ? 0.7 : 1.45), one); H.premultiply(O); parts.shaft.setMatrixAt(i, H); parts.blade.setMatrixAt(i, a === 'beat' || a === 'aim' || a === 'herd' ? Z : H); } else { parts.shaft.setMatrixAt(i, Z); parts.blade.setMatrixAt(i, Z); }
        parts.load.setMatrixAt(i, p.carry ? G : Z);
        const sk = SKIN[p.id % 3], sh = (p.f ? DRESS : SHIRT)[(p.fam ?? p.id) % 6];
        parts.torso.setColorAt(i, sh); parts.armL.setColorAt(i, sh); parts.armR.setColorAt(i, sh); parts.skirt.setColorAt(i, sh); parts.head.setColorAt(i, sk); parts.brim.setColorAt(i, HAT[p.id % 3]); parts.crown.setColorAt(i, HAT[p.id % 3]); parts.kappie.setColorAt(i, KAPPIE); parts.legL.setColorAt(i, PANTS[p.id % 3]); parts.legR.setColorAt(i, PANTS[p.id % 3]); parts.shaft.setColorAt(i, a === 'aim' ? gun : wood); parts.blade.setColorAt(i, iron);
        if (p.look) { const k = SKIN2[p.id % 3], w = WRAP[p.look][p.id % 3]; parts.head.setColorAt(i, k); parts.armL.setColorAt(i, k); parts.armR.setColorAt(i, k); parts.legL.setColorAt(i, k); parts.legR.setColorAt(i, k); parts.torso.setColorAt(i, w); parts.skirt.setColorAt(i, HIDE[p.id % 3]); parts.kappie.setColorAt(i, HAIR); }
        if (p.carry) parts.load.setColorAt(i, loadCol[Object.keys(p.carry)[0]] || wood);
      }
      for (const k in parts) { parts[k].instanceMatrix.needsUpdate = true; if (parts[k].instanceColor) parts[k].instanceColor.needsUpdate = true; }
    },
  };
}

// Animals potter about: walk a little, stop, graze.
export function makeAnimals(scene) {
  const kinds = {}, get = (k) => { if (!kinds[k]) { const im = new THREE.InstancedMesh(beastGeo(k), SOLID, 140); im.castShadow = true; im.frustumCulled = false; im.count = 0; scene.add(im); kinds[k] = { im, n: 0 }; } return kinds[k]; };
  const herds = new Map(), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
  function herd(key, kind, n, cx, cz, rx, rz, sc, dt, t, speed = 0.5, free = null) {
    let h = herds.get(key); if (!h) herds.set(key, (h = { a: [] })); h.seen = true;
    while (h.a.length < n) { const x = rnd(-rx, rx), z = rnd(-rz, rz); h.a.push({ x, z, tx: x, tz: z, h: rnd(6.28), w: rnd(4), s: rnd(0.88, 1.08), m: Math.random() }); } h.a.length = n;
    for (const a of h.a) {
      a.w -= dt; const dx = a.tx - a.x, dz = a.tz - a.z, L = Math.hypot(dx, dz), go = a.w < 0 && L > 0.1;
      if (a.w < 0 && L <= 0.1) { a.w = rnd(1.5, 7); a.tx = rnd(-rx, rx); a.tz = rnd(-rz, rz); }
      if (go) { a.x += (dx / L) * speed * dt; a.z += (dz / L) * speed * dt; const want = Math.atan2(dx, dz); a.h += Math.atan2(Math.sin(want - a.h), Math.cos(want - a.h)) * Math.min(1, dt * 4); }
      const K = get(kind === 'cattle' && a.m < 0.4 ? 'cattle2' : kind); if (K.n >= 140) continue; const x = cx + a.x, z = cz + a.z; if (free && !free(x, z)) continue;
      E.set(go ? Math.sin(t * 7 + a.m * 9) * 0.03 : 0.05 * Math.max(0, Math.sin(t * 0.8 + a.m * 9)), a.h, go ? Math.sin(t * 6 + a.m * 9) * 0.04 : 0, 'YXZ'); M.compose(P.set(x, heightAt(x, z) + (go ? Math.abs(Math.sin(t * 7 + a.m * 9)) * 0.03 : 0), z), Q.setFromEuler(E), S.setScalar(a.s * sc)); K.im.setMatrixAt(K.n++, M);
    }
  }
  // the trek oxen graze on the nearest open patch to the camp
  let ox = [9.5, 13.5];
  function moveOxen(taken) { for (let r = 0; r < 14; r++) for (let k = 0; k < 16; k++) { const a = 0.9 + k * 0.393, x = Math.cos(a) * (13 + r * 2), z = 6 + Math.sin(a) * (13 + r * 2), [i, j] = cellAt(x, z); let ok = true; for (let q = -2; q <= 2 && ok; q++) for (let w = -2; w <= 2; w++) if (i + q < 0 || j + w < 0 || i + q >= N || j + w >= N || GROUND[(j + w) * N + i + q] !== 0 || taken(i + q, j + w) !== undefined) { ok = false; break; } if (ok) { ox = [x, z]; return; } } }
  return {
    moveOxen,
    update(s, t, dt, taken) {
      const open = (x, z) => taken(...cellAt(x, z)) === undefined;
      for (const k in kinds) kinds[k].n = 0; for (const h of herds.values()) h.seen = false;
      for (const b of s.bld) { const B = BLD[b.type]; if (B.kind !== 'herd' || b.prog < 1 || !(b.n >= 1)) continue; if (s.away && isWinter(s) && b.type !== 'coop') continue; const [x, z] = centreOf(b), w = (b.rot % 2 ? B.d : B.w) - 1, d = (b.rot % 2 ? B.w : B.d) - 1; herd('b' + b.uid, B.beast, Math.floor(b.n), x, z, w, d, B.beast === 'chicken' ? 1.25 : 0.95, dt, t, B.beast === 'chicken' ? 0.8 : 0.45); }
      for (const n of NODES) if (n.type === 'game') { const [x, z] = nodePos(n, s.t); herd('g' + n.id, 'game', Math.round(s.nodes[n.id] / 3.6), x, z, 6, 6, 1, dt, t, 0.8, open); }
      herd('oxen', 'ox', Math.min(6, s.wagons * 2), ox[0], ox[1], 3, 2.6, 1, dt, t, 0.35, open);
      for (const [k, h] of herds) if (!h.seen) herds.delete(k);
      for (const k in kinds) { kinds[k].im.count = kinds[k].n; kinds[k].im.instanceMatrix.needsUpdate = true; }
    },
  };
}

export function makeSmoke(scene, max) {
  const tex = ctex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const puffs = Array.from({ length: max }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xd8d2c8, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); return s; });
  return { update(points, t) { const per = 4; for (let i = 0; i < max; i++) { const p = points[Math.floor(i / per)], s = puffs[i]; s.visible = !!p; if (!p) continue; const u = (t * 0.16 + (i % per) / per + Math.floor(i / per) * 0.137) % 1; s.position.set(p[0] + u * 1.5 + Math.sin(u * 5 + i) * 0.2, p[1] + u * 3.4, p[2] + u * 0.5); s.scale.setScalar(0.35 + u * 1.6); s.material.opacity = 0.55 * Math.min(1, u * 6) * (1 - u); } } };
}
