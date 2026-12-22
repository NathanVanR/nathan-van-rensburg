// Traders and trek wagons on the move. The simulation gives one leading point; the oxen, wagon and walkers follow
// its trail, and spread out to rest and graze when they stop.
import * as THREE from 'three';
import { heightAt } from '../engine/map.js';
import { beastGeo, model } from './models.js';
import { SOLID, stamp } from './kit.js';

// back: metres behind the lead. side: metres to the right. rest: where it goes when camped, [right, ahead] of the lead.
const SPAN = [['ox', 0, -0.6, [-4.4, 1.4]], ['ox', 0, 0.6, [-3.2, -1.2]], ['ox', 2.7, -0.6, [-5, -2.6]], ['ox', 2.7, 0.6, [-3.4, -4.4]], ['wagon', 7, 0, [0, -2]]];
const PARTY = {
  smous: [...SPAN, ['man', 2.4, 2, [2.2, 0.4], {}], ['woman', 5, 1.9, [2.5, -1.8], {}]],
  trek: [...SPAN, ['man', 1, 1.8], ['man', 5, -1.9]],
  hlubi: [['man', 0, 0, [0, 1], { carry: { iron: 1 } }], ['woman', 1.7, 0.4, [1.6, 0.3], { carry: { maize: 1 } }], ['man', 3.4, -0.2, [-1.5, 0], { carry: { reeds: 1 } }], ['woman', 5, 0.3, [0.7, -1.6], { carry: { veg: 1 } }]],
  zulu: [['man', 0, 0, [0, 1.4], {}], ['cattle', 2.6, 0.7, [-3, -1.6]], ['cattle2', 4.2, -0.8, [2.6, -2.2]], ['cattle', 6, 0.6, [-0.6, -4]], ['man', 8.4, -0.3, [1.8, 0.6], { act: 'herd' }]],
};
const LOOK = { hlubi: 1, zulu: 2 };

export function makeCaravans(scene) {
  const live = new Map(), geo = {}, people = [];
  const body = (k) => { if (k === 'wagon') return stamp(model('wagon').t); const m = new THREE.Mesh((geo[k] ||= beastGeo(k)), SOLID); m.castShadow = true; return m; };
  // The point `back` metres behind the lead, and the direction of travel there.
  function along(c, back) {
    const T = c.trail; let i = T.length - 1, left = back; while (i > 0) { const a = T[i], b = T[i - 1], L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (L >= left && L > 0) { const k = left / L; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(a[0] - b[0], a[1] - b[1])]; } left -= L; i--; }
    const a = T[0], h = T.length > 1 ? Math.atan2(T[1][0] - a[0], T[1][1] - a[1]) : c.h; return [a[0] - Math.sin(h) * left, a[1] - Math.cos(h) * left, h];
  }
  function one(key, kind, v, dt, t, id0) {
    let c = live.get(key); if (!c) { c = { items: PARTY[kind].map(([k, back, side, rest, look]) => ({ k, back, side, rest, look, m: k === 'man' || k === 'woman' ? null : body(k), h: v.h })), trail: [[v.x, v.z]], h: v.h, grow: v.st === 'here' ? 1 : 0 }; for (const q of c.items) if (q.m) scene.add(q.m); live.set(key, c); }
    c.seen = true; c.grow = Math.min(1, c.grow + dt * 0.8); c.h = v.h; const T = c.trail, e = T.at(-1), step = Math.hypot(v.x - e[0], v.z - e[1]);
    if (step > 12) { T.length = 0; T.push([v.x, v.z]); } else if (step > 0.2) { T.push([v.x, v.z]); if (T.length > 90) T.shift(); }
    const camped = v.st === 'here';
    c.items.forEach((q, i) => {
      const [ax, az, ah] = along(c, q.back), still = camped && q.rest, sn = Math.sin(still ? c.h : ah), cs = Math.cos(still ? c.h : ah), [sx, f] = still ? q.rest : [q.side, 0], bx = still ? v.x : ax, bz = still ? v.z : az, tx = bx - cs * sx + sn * f, tz = bz + sn * sx + cs * f;
      if (q.x === undefined) { q.x = tx; q.z = tz; q.h = ah; }
      const dx = tx - q.x, dz = tz - q.z, L = Math.hypot(dx, dz), far = L > 14, go = Math.min(L, (camped ? 1.5 : 5) * dt), walk = L > 0.06; if (far) { q.x = tx; q.z = tz; } else if (L > 0) { q.x += (dx / L) * go; q.z += (dz / L) * go; }
      const want = still && q.k === 'wagon' ? c.h : still && !walk ? c.h + (q.m ? 1.1 + i * 1.3 : Math.PI + (i - 1) * 0.5) : camped && walk && q.rest ? Math.atan2(dx, dz) : ah; q.h += Math.atan2(Math.sin(want - q.h), Math.cos(want - q.h)) * Math.min(1, dt * 4);
      if (!q.m) { people.push({ id: id0 + i, f: q.k === 'woman', x: q.x, z: q.z, h: q.h, act: walk ? 'walk' : (q.look && q.look.act) || 'idle', carry: still && !walk ? null : q.look && q.look.carry, look: LOOK[kind] || 0 }); return; }
      const y = heightAt(q.x, q.z); q.m.scale.setScalar(Math.max(0.01, c.grow));
      if (q.k === 'wagon') { const a = heightAt(q.x + Math.sin(q.h) * 1.3, q.z + Math.cos(q.h) * 1.3), b = heightAt(q.x - Math.sin(q.h) * 1.3, q.z - Math.cos(q.h) * 1.3); q.m.position.set(q.x, y + (walk ? Math.abs(Math.sin(t * 5)) * 0.03 : 0), q.z); q.m.rotation.set(-Math.atan2(a - b, 2.6), q.h, walk ? Math.sin(t * 4) * 0.015 : 0, 'YXZ'); }
      else { q.m.position.set(q.x, y + (walk ? Math.abs(Math.sin(t * 7 + i)) * 0.03 : 0), q.z); q.m.rotation.set(walk ? Math.sin(t * 7 + i) * 0.03 : 0.05 * Math.max(0, Math.sin(t * 0.8 + i * 2)), q.h, walk ? Math.sin(t * 6 + i) * 0.04 : 0, 'YXZ'); }
    });
  }
  const drop = (key, c) => { for (const q of c.items) if (q.m) scene.remove(q.m); live.delete(key); };
  return {
    // dt is game time. Returns the walkers, drawn together with everybody else.
    update(s, t, dt) {
      people.length = 0; for (const c of live.values()) c.seen = false;
      s.vis.forEach((v) => one(v.who, v.who, v, dt, t, { smous: 9001, hlubi: 9020, zulu: 9040 }[v.who]));
      for (const k of s.treks) if (k.st !== 'road') one('t' + k.id + k.st, 'trek', k, dt, t, 9060 + (k.id % 50));
      for (const [key, c] of live) if (!c.seen) drop(key, c);
      return people;
    },
    clear() { for (const [key, c] of live) drop(key, c); },
    // Which trader was tapped?
    at(x, z) { for (const [key, c] of live) if (LOOK[key] || key === 'smous') if (c.items.some((q) => Math.hypot(q.x - x, q.z - z) < (q.k === 'wagon' ? 2.4 : 1.4))) return key; return null; },
  };
}
