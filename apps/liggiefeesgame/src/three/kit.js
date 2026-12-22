// Shared building blocks for the 3D scene: materials, canvas textures, the string-light system.
import * as THREE from 'three';

export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

const matCache = new Map();
export function mat(color, o = {}) {
  const k = o.map || o.bumpMap || o.emissiveMap ? null : color + '|' + JSON.stringify(o);
  if (k && matCache.has(k)) return matCache.get(k);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, envMapIntensity: 0.55, ...o });
  if (k) matCache.set(k, m);
  return m;
}
export const glow = (c, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const glowCache = new Map();
export const glowM = (c, k = 2) => { const key = c + '|' + k; if (!glowCache.has(key)) glowCache.set(key, glow(c, k)); return glowCache.get(key); };

export function ctex(w, h, draw, rep, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (rep) t.repeat.set(rep[0], rep[1]); return t;
}

export const T = {};
export function initTextures() {
  T.glow = ctex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  T.puff = ctex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  T.wood = ctex(256, 256, (x, w, h) => { x.fillStyle = '#6a4a2c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const v = rnd(-14, 14); x.fillStyle = `rgb(${106 + v | 0},${74 + v | 0},${44 + v | 0})`; x.fillRect(0, i * 32 + 1, w, 30); } for (let i = 0; i < 400; i++) { x.strokeStyle = `rgba(0,0,0,${rnd(0.04, 0.14)})`; x.beginPath(); const y = rnd(h); x.moveTo(rnd(w), y); x.lineTo(rnd(w), y + rnd(-2, 2)); x.stroke(); } }, [2, 2]);
  T.foliage = ctex(256, 256, (x, w, h) => { x.fillStyle = '#1f5a30'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const g = rnd(40, 120) | 0; x.strokeStyle = `rgb(${g * 0.3 | 0},${g},${g * 0.45 | 0})`; x.lineWidth = rnd(0.8, 2); const px = rnd(w), py = rnd(h), a = rnd(-0.9, 0.9) + Math.PI / 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * rnd(6, 14), py + Math.sin(a) * rnd(6, 14)); x.stroke(); } }, [2, 2]);
  T.leaves = ctex(256, 256, (x, w, h) => { x.fillStyle = '#2d6a34'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { const g = rnd(60, 150) | 0; x.fillStyle = `rgb(${g * 0.45 | 0},${g},${g * 0.4 | 0})`; x.beginPath(); x.arc(rnd(w), rnd(h), rnd(2, 6), 0, 7); x.fill(); } }, [2, 2]);
  T.stripe = ctex(64, 64, (x, w, h) => { x.fillStyle = '#f4efe6'; x.fillRect(0, 0, w, h); x.fillStyle = '#d3202a'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w / 2, 0); x.lineTo(0, h / 2); x.fill(); x.beginPath(); x.moveTo(w, 0); x.lineTo(w, h / 2); x.lineTo(w / 2, h); x.lineTo(0, h); x.lineTo(0, h / 2); x.lineTo(w / 2, 0); x.fill(); x.beginPath(); x.moveTo(w, h / 2); x.lineTo(w, h); x.lineTo(w / 2, h); x.fill(); });
  T.cookie = ctex(128, 128, (x, w, h) => { x.fillStyle = '#9a6234'; x.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { const v = rnd(-22, 22); x.fillStyle = `rgba(${150 + v | 0},${96 + v | 0},${52 + v | 0},.6)`; x.fillRect(rnd(w), rnd(h), rnd(1, 4), rnd(1, 4)); } }, [2, 2]);
}
const signCache = new Map();
export function signTex(txt, bg = '#7a1f16', fg = '#fff', w = 256, h = 96) {
  const k = txt + bg + fg; if (signCache.has(k)) return signCache.get(k);
  const t = ctex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = '#f6c63a'; x.lineWidth = 5; x.strokeRect(5, 5, w - 10, h - 10); x.fillStyle = fg; let fs = 44; x.font = `bold ${fs}px Georgia,serif`; while (x.measureText(txt).width > w - 24 && fs > 14) { fs -= 2; x.font = `bold ${fs}px Georgia,serif`; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + 2); });
  signCache.set(k, t); return t;
}

/* ---------- little mesh helpers ---------- */
export const bx = (p, w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
export const cy = (p, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 12) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); p.add(o); return o; };
export const sp = (p, r, m, x = 0, y = 0, z = 0, ws = 16, hs = 12) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); p.add(o); return o; };
export const cone = (p, r, h, m, x = 0, y = 0, z = 0, seg = 12) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m); o.position.set(x, y, z); p.add(o); return o; };
export const cap = (p, r, l, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m); o.position.set(x, y, z); p.add(o); return o; };
export const torus = (p, R, r, m, x = 0, y = 0, z = 0, rx = 0, arc = Math.PI * 2) => { const o = new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, 40, arc), m); o.position.set(x, y, z); o.rotation.x = rx; p.add(o); return o; };
export function rod(p, a, b, r, m, seg = 6) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), m); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); p.add(o); return o; }
export function halo(p, c, s, x, y, z, op = 0.5) { const sp_ = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op })); sp_.scale.set(s, s, 1); sp_.position.set(x, y, z); sp_.userData.halo = true; p.add(sp_); return sp_; }
export function pool(p, x, z, s, c, op = 0.35) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: T.glow, color: c, blending: THREE.AdditiveBlending, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.07, z); m.userData.pool = true; p.add(m); return m; }
export const sayAll = (o, c = true, r = true) => { o.traverse((k) => { if (k.isMesh && !k.userData.pool && !(k.material && k.material.blending === THREE.AdditiveBlending)) { k.castShadow = c; k.receiveShadow = r; } }); return o; };

/* ---------- string lights: instanced HDR bulbs, colours animated on the CPU ---------- */
export const PAL = [[1, 0.18, 0.15], [1, 0.78, 0.18], [0.2, 1, 0.4], [0.25, 0.6, 1], [1, 0.45, 0.95], [1, 0.95, 0.85]];
export const bulbs = {
  sets: [],
  geo: new THREE.SphereGeometry(0.07, 8, 6),
  mat: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  // positions are local to `parent`. mode: chase | twinkle | warm | rows
  add(pos, parent, mode = 'chase', speed = 2.5, size = 1, rowLen = 12) {
    const im = new THREE.InstancedMesh(this.geo, this.mat, pos.length), m = new THREE.Matrix4(), s = new THREE.Vector3(size, size, size), q = new THREE.Quaternion();
    pos.forEach((p, i) => { m.compose(new THREE.Vector3(p[0], p[1], p[2]), q, s); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color(1, 1, 1)); });
    im.frustumCulled = false; parent.add(im);
    const set = { im, n: pos.length, mode, sp: speed, ph: rnd(10), rowLen };
    this.sets.push(set); return set;
  },
  prune(root) { this.sets = this.sets.filter((s) => { let o = s.im; while (o.parent) o = o.parent; if (o === root) return true; s.im.dispose(); return false; }); },
  paint(t) {
    for (const b of this.sets) {
      const a = b.im.instanceColor.array;
      for (let i = 0; i < b.n; i++) {
        let c, k;
        if (b.mode === 'chase') { c = PAL[(i + Math.floor((t + b.ph) * b.sp)) % 6]; k = 1.9; }
        else if (b.mode === 'rows') { c = PAL[(Math.floor(i / b.rowLen) + Math.floor((t + b.ph) * b.sp)) % 6]; k = 2.2; }
        else if (b.mode === 'twinkle') { c = PAL[((i * 7 + b.ph) | 0) % 6]; k = 1.3 + 0.6 * Math.sin(t * b.sp * 2 + i * 1.9); }
        else { c = [1, 0.76, 0.42]; k = 1.7 + 0.12 * Math.sin(t * 5 + i * 2.3); }
        a[i * 3] = c[0] * k; a[i * 3 + 1] = c[1] * k; a[i * 3 + 2] = c[2] * k;
      }
      b.im.instanceColor.needsUpdate = true;
    }
  },
};

/* ---------- people (guests, elves, performers) ---------- */
export function person(coat, hat, skin = 0xe0ac69, h = 1.7, hatKind = 'santa') {
  const g = new THREE.Group(), s = h / 1.7;
  const b = cap(g, 0.17 * s, 0.5 * s, mat(coat), 0, 1.05 * s, 0); b.scale.z = 0.8;
  sp(g, 0.14 * s, mat(skin), 0, 1.55 * s, 0);
  if (hatKind === 'santa') { const c = cone(g, 0.13 * s, 0.3 * s, mat(hat), 0, 1.78 * s, 0); c.rotation.z = 0.15; sp(g, 0.04 * s, mat(0xffffff), 0.05 * s, 1.93 * s, 0); }
  else if (hatKind === 'elf') { const c = cone(g, 0.12 * s, 0.4 * s, mat(hat), 0, 1.85 * s, 0); c.rotation.z = -0.3; sp(g, 0.035 * s, glowM(0xffd040, 1.5), -0.1 * s, 2.0 * s, 0); }
  for (const d of [-1, 1]) { cy(g, 0.06 * s, 0.05 * s, 0.7 * s, mat(0x2a3350), d * 0.09 * s, 0.35 * s, 0, 8); cap(g, 0.045 * s, 0.4 * s, mat(coat), d * 0.24 * s, 1.05 * s, 0); }
  return g;
}
