// Draws the dangers: flames, smoke and burnt ground, the locust cloud, lions, flood water, earth walls, and the
// flag that shows where people were sent. Everything is read from the simulation; nothing here changes it.
import * as THREE from 'three';
import { heightAt, cellCentre, N, CS } from '../engine/map.js';
import { centreOf, dims } from '../engine/sim.js';
import { beastGeo } from './models.js';
import { SOLID, ctex, bake, cy, bx } from './kit.js';

const hash = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const xz = (k) => cellCentre(k % N, Math.floor(k / N));

export function makeDangers(scene, river, coarse) {
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
  const inst = (geo, mat, max) => { const m = new THREE.InstancedMesh(geo, mat, max); m.count = 0; m.frustumCulled = false; scene.add(m); return m; };
  const put = (m, i, x, y, z, ry, sx, sy = sx, sz = sx) => { m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(sx, sy, sz))); };

  /* flames: an outer and an inner tongue, three to a square */
  const tongue = new THREE.ConeGeometry(0.42, 1.5, 6); tongue.translate(0, 0.72, 0);
  const FL = coarse ? 420 : 900, outer = inst(tongue, new THREE.MeshBasicMaterial({ color: 0xff7a1f, transparent: true, opacity: 0.6, depthWrite: false }), FL), inner = inst(tongue, new THREE.MeshBasicMaterial({ color: 0xffe07a }), FL);
  /* burnt and cut ground, laid over the terrain */
  const MAXG = 2600, patch = new THREE.PlaneGeometry(4.4, 4.4); patch.rotateX(-Math.PI / 2);
  const ground = inst(patch, new THREE.MeshStandardMaterial({ map: ctex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 8, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAXG); ground.setColorAt(0, C.set(0)); ground.receiveShadow = true;
  const nrm = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0); let gsig = '';
  function lay(s) {
    const c = s.crisis?.k === 'fire' ? s.crisis : null, sig = `${s.scar.length}|${s.brk.v}|${c ? c.gone.length + ',' + c.cut.length : ''}`; if (sig === gsig) return; gsig = sig; let i = 0;
    const cell = (k, cut) => { if (i >= MAXG) return; const [x, z] = xz(k), e = 0.9; nrm.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize(); const r = 0.85 + hash(k) * 0.35; ground.setMatrixAt(i, M.compose(P.set(x, heightAt(x, z) + 0.07, z), Q.setFromUnitVectors(up, nrm), S.set(r, 1, r))); const v = 0.75 + hash(k + 5) * 0.5; ground.setColorAt(i++, C.set(cut ? 0x7a5434 : 0x2b221c).multiplyScalar(v)); };
    for (const k of s.brk.cut) cell(k, true); for (const k of s.scar) cell(k, false); if (c) { for (const k of c.gone) cell(k, false); for (const k of c.cut) cell(k, true); }
    ground.count = i; ground.instanceMatrix.needsUpdate = true; ground.instanceColor.needsUpdate = true;
  }
  /* smoke */
  const puff = ctex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const puffs = Array.from({ length: coarse ? 26 : 48 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0x6a5a50, transparent: true, opacity: 0, depthWrite: false })); o.visible = false; scene.add(o); return o; });
  function smokeFrom(pts, t, wind, big) { puffs.forEach((o, i) => { const p = pts.length ? pts[Math.floor(hash(i + 3) * pts.length)] : null; o.visible = !!p; if (!p) return; const u = (t * 0.13 + hash(i)) % 1; o.position.set(p[0] + wind[0] * u * 14 + (hash(i + 9) - 0.5) * 4, heightAt(p[0], p[1]) + 1 + u * 15, p[1] + wind[1] * u * 14 + (hash(i + 7) - 0.5) * 4); o.scale.setScalar((2.5 + u * 9) * big); o.material.opacity = 0.42 * Math.min(1, u * 5) * (1 - u); }); }

  /* locusts: one cloud of small wings */
  const LN = coarse ? 420 : 900, wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([-0.16, 0.04, 0, 0, 0, 0.12, 0, 0, -0.12, 0.16, 0.04, 0, 0, 0, -0.12, 0, 0, 0.12], 3));
  const swarm = inst(wing, new THREE.MeshBasicMaterial({ color: 0x5c4320, side: THREE.DoubleSide }), LN);
  /* lions */
  const lion = inst(beastGeo('lion'), SOLID, 6); lion.castShadow = true;
  /* earth walls */
  const wall = inst(new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0x8a6644, roughness: 1 }), 500); wall.castShadow = true;
  /* flood water: a wide sheet that rises out of the river */
  const sheet = river.clone(); sheet.material = river.material.clone(); sheet.material.color.set(0xb09470); sheet.material.opacity = 0.85; sheet.visible = false; scene.add(sheet);
  { const a = river.geometry.attributes.position, g = river.geometry.clone(), b = g.attributes.position; for (let i = 0; i < a.count; i += 2) { const mid = (a.getX(i) + a.getX(i + 1)) / 2; b.setX(i, mid - 15); b.setX(i + 1, mid + 15); } sheet.geometry = g; }
  /* the flag */
  const flag = (() => { const g = new THREE.Group(); cy(g, 0.05, 0.06, 3.4, 0x6a4a30, 0, 1.7, 0, 6); bx(g, 1.3, 0.75, 0.05, 0xd0452c, 0.66, 2.95, 0); const m = new THREE.Mesh(bake(g).solid, SOLID); m.castShadow = true; m.visible = false; scene.add(m); return m; })();
  const alarm = Array.from({ length: 1 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xff8a5a, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 5; m.visible = false; scene.add(m); return m; })[0];

  let haze = 0;
  return {
    get haze() { return haze; },
    update(s, t, dt) {
      const c = s.crisis, k = c?.k; lay(s);
      // fire
      let n = 0; const pts = []; if (k === 'fire') { for (const ks of Object.keys(c.cells)) { const q = +ks, [x, z] = xz(q), y = heightAt(x, z); if (hash(q) < 0.5) pts.push([x, z]); for (let i = 0; i < 3 && n < FL; i++) { const a = hash(q * 3 + i), f = 0.75 + 0.35 * Math.sin(t * (9 + a * 5) + a * 40) + a * 0.35, px = x + (hash(q + i * 17) - 0.5) * 1.7, pz = z + (hash(q + i * 31) - 0.5) * 1.7; put(outer, n, px, y, pz, t * 2 + a * 6, 0.95, f, 0.95); put(inner, n, px, y, pz, -t * 2 + a * 6, 0.62, f * 0.7, 0.62); n++; } } if (!pts.length) pts.push(c.from); }
      for (const m of [outer, inner]) { m.count = n; m.instanceMatrix.needsUpdate = true; } smokeFrom(pts, t, k === 'fire' ? c.wind : [0, 0], k === 'fire' && c.st === 'warn' ? 1.25 : 1);
      haze += ((k === 'fire' ? Math.min(1, 0.35 + n / 260) : k === 'locusts' ? 0.35 : 0) - haze) * 0.03;
      // locusts
      if (k === 'locusts') { const m = Math.round(LN * Math.min(1, Math.max(0.05, c.str / 110))), R = 7; for (let i = 0; i < m; i++) { const a = hash(i) * 6.283 + t * (0.5 + hash(i + 1)), r = R * Math.sqrt(hash(i + 2)), x = c.x + Math.cos(a) * r + Math.sin(t * 3 + i) * 0.6, z = c.z + Math.sin(a) * r + Math.cos(t * 2.6 + i) * 0.6; put(swarm, i, x, heightAt(x, z) + 0.6 + hash(i + 4) * 4.5 + Math.sin(t * 5 + i) * 0.4, z, a, 1.5, 1.5 * Math.sin(t * 22 + i), 1.5); } swarm.count = m; swarm.instanceMatrix.needsUpdate = true; } else swarm.count = 0;
      // lions
      if (k === 'lions') { const l = c.st === 'on' ? c.lions : []; l.slice(0, 6).forEach((o, i) => { const run = o.st !== 'eat', y = heightAt(o.x, o.z) + (run ? Math.abs(Math.sin(t * 8 + i)) * 0.08 : 0); E.set(run ? Math.sin(t * 8 + i) * 0.06 : 0.12 + Math.sin(t * 3 + i) * 0.05, o.h, 0, 'YXZ'); lion.setMatrixAt(i, M.compose(P.set(o.x, y, o.z), Q.setFromEuler(E), S.setScalar(1.75))); E.set(0, 0, 0, 'XYZ'); }); lion.count = Math.min(6, l.length); lion.instanceMatrix.needsUpdate = true; } else lion.count = 0;
      // flood
      const lv = k === 'flood' ? c.level : 0; sheet.visible = lv > 0.02; if (sheet.visible) sheet.position.y = lv * 1.15 - 0.12;
      let w = 0; if (k === 'flood') for (const b of s.bld) { const v = c.wall[b.uid]; if (!v) continue; const [x, z] = centreOf(b), d = dims(b.type, b.rot), a = d.w * CS / 2 + 0.6, e = d.d * CS / 2 + 0.6, around = 4 * (a + e), m = Math.ceil(around / 0.8 * v); for (let i = 0; i < m && w < 500; i++) { let q = (i / m) * around, px, pz; if (q < 2 * a) { px = -a + q; pz = -e; } else if ((q -= 2 * a) < 2 * e) { px = a; pz = -e + q; } else if ((q -= 2 * e) < 2 * a) { px = a - q; pz = e; } else { q -= 2 * a; px = -a; pz = e - q; } put(wall, w++, x + px, heightAt(x + px, z + pz) + 0.15, z + pz, i, 1, 0.8 + v * 0.8, 1); } } wall.count = w; wall.instanceMatrix.needsUpdate = true;
      // where people were sent
      const r = c?.rally; flag.visible = alarm.visible = !!r; if (r) { const y = heightAt(r[0], r[1]); flag.position.set(r[0], y, r[1]); flag.rotation.y = Math.sin(t * 1.5) * 0.2; alarm.position.set(r[0], y + 0.3, r[1]); alarm.scale.setScalar(2 + ((t * 0.8) % 1) * 2.5); alarm.material.opacity = 0.8 * (1 - ((t * 0.8) % 1)); }
    },
  };
}
