// Renderer, sky, daylight, camera and input, and the job of keeping the 3D town in step with the simulation.
import * as THREE from 'three';
import { heightAt, N, CS, X0, NODES, nodePos } from '../engine/map.js';
import { BLD, CROP } from '../engine/data.js';
import { centreOf, dims } from '../engine/sim.js';
import { MONTH } from '../engine/data.js';
import { makeTerrain, makeRiver, makeMountains, makeNodes, makeGrass, uDry, uTime } from './land.js';
import { makePeople, makeAnimals, makeSmoke } from './life.js';
import { makeCaravans } from './caravans.js';
import { makeDangers } from './dangers.js';
import { model } from './models.js';
import { stamp, GLOW, SOLID, bake, bx, cy, sp, cone } from './kit.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DAY = 170; // real seconds from sunrise to sunrise

/* ---------- crops ---------- */
const cropCache = {};
function cropGeo(kind) {
  if (cropCache[kind]) return cropCache[kind]; const B = BLD[kind], w = B.w * CS - 1, d = B.d * CS - 1, g = new THREE.Group();
  if (kind === 'orchard') { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = -2.4 + i * 2.4, z = -2.4 + j * 2.4; cy(g, 0.07, 0.1, 0.9, 0x5d4630, x, 0.45, z, 6); sp(g, 0.72, 0xffffff, x, 1.4, z, 8, 6); sp(g, 0.5, 0xe8e8e8, x + 0.3, 1.75, z - 0.2, 7, 5); } }
  else { const sx = kind === 'wheat' ? 0.42 : kind === 'veg' ? 0.95 : 0.72, sz = kind === 'wheat' ? 0.42 : 0.95; for (let x = -w / 2 + 0.3, i = 0; x < w / 2; x += sx, i++) for (let z = -d / 2 + 0.4, j = 0; z < d / 2; z += sz, j++) { const a = x + Math.sin(i * 9 + j * 5) * 0.08, b = z + Math.cos(i * 7 + j * 3) * 0.1, h = 0.9 + ((i * 7 + j * 11) % 5) * 0.05;
    if (kind === 'maize') { cy(g, 0.03, 0.045, 1.5 * h, 0xf0f0f0, a, 0.75 * h, b, 4); for (const r of [0, 2.1, 4.2]) { const l = cone(g, 0.06, 0.85, 0xffffff, a + Math.cos(r + i) * 0.2, (0.75 + r * 0.1) * h, b + Math.sin(r + i) * 0.2, 3); l.rotation.set(Math.sin(r + i) * 0.8, 0, -Math.cos(r + i) * 0.8); } }
    else if (kind === 'wheat') cone(g, 0.1, 0.85 * h, 0xffffff, a, 0.42 * h, b, 4); else { sp(g, 0.26, 0xffffff, a, 0.16, b, 6, 4).scale.y = 0.7; if ((i + j) % 2) sp(g, 0.15, 0xffa050, a + 0.25, 0.13, b + 0.15, 6, 4); } } }
  return (cropCache[kind] = bake(g).solid);
}
const soilCache = {};
function soilGeo(kind) { if (soilCache[kind]) return soilCache[kind]; const B = BLD[kind], w = B.w * CS - 0.4, d = B.d * CS - 0.4, g = new THREE.Group(); bx(g, w, 1, d, kind === 'orchard' ? 0x7f8a48 : 0x6f4d30, 0, -0.42, 0); if (kind !== 'orchard') for (let z = -d / 2 + 0.4; z < d / 2; z += 0.95) bx(g, w - 0.3, 0.12, 0.4, 0x7f5a3a, 0, 0.1, z); for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) cy(g, 0.06, 0.07, 0.9, 0x7a5533, x, 0.4, z, 5); return (soilCache[kind] = bake(g).solid); }
const LOOK = { maize: [0x7fae3c, 0xd8b04a], wheat: [0x8fb04a, 0xe2bd55], veg: [0x5f9a3a, 0x86a83c], orchard: [0x5f8f3c, 0xe59a55] };

export function createWorld(canvas, opts = {}) {
  const coarse = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd8c9a8, 90, 460);
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 1500);
  const uSky = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color() }, night: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uSky, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,low,sun,glow;uniform float night;varying vec3 d;float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(low,top,pow(smoothstep(0.,.55,y),.7));float m=max(dot(v,sun),0.);c+=glow*(pow(m,6.)*.25+pow(m,60.)*.5+smoothstep(.9992,.9996,m)*4.);
    vec3 p=v*170.;vec3 f=fract(p)-.5;c+=night*vec3(.8,.88,1.)*smoothstep(.22,0.,length(f))*step(.97,h(floor(p)))*smoothstep(.03,.3,v.y);gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xcfe0f0, 0x8a7348, 1.3), sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; scene.add(hemi, sun, sun.target);
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);

  const terrain = makeTerrain(), river = makeRiver(); scene.add(terrain, river, makeMountains());
  const nodes = makeNodes(scene), grass = makeGrass(scene, coarse ? 2600 : 6500), people = makePeople(scene), animals = makeAnimals(scene), caravans = makeCaravans(scene), dangers = makeDangers(scene, river, coarse), smoke = makeSmoke(scene, coarse ? 32 : 64);
  let quality = 'high';
  function setQuality(q) { quality = q; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q === 'low' ? 1 : coarse ? 1.75 : 2)); sun.castShadow = q !== 'low'; resize(); }
  function resize() { const r = canvas.getBoundingClientRect(), w = Math.max(2, r.width), h = Math.max(2, r.height); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  /* ---------- buildings ---------- */
  const town = new THREE.Group(); scene.add(town); const live = new Map(); let sim = null, wagons = [], shape = '';
  const levelAt = (type, ix, iz, rot) => { const { w, d } = dims(type, rot); let m = -9; for (const a of [0.1, 0.5, 0.9]) for (const b of [0.1, 0.5, 0.9]) m = Math.max(m, heightAt(X0 + (ix + w * a) * CS, X0 + (iz + d * b) * CS)); return m; };
  function buildField(type) { const g = new THREE.Group(), soil = new THREE.Mesh(soilGeo(type), SOLID); soil.receiveShadow = true; const mat = SOLID.clone(), crop = new THREE.Mesh(cropGeo(type), mat); crop.castShadow = !coarse; crop.receiveShadow = true; g.add(soil, crop); g.userData = { crop, mat, dyn: {} }; return g; }
  const isField = (t) => BLD[t] && BLD[t].kind === 'field';
  function make(type) { return isField(type) ? buildField(type) : stamp(model(type).t); }
  const frameGeo = (() => { const g = new THREE.Group(); for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) cy(g, 0.05, 0.06, 2, 0xa07a4c, x, 1, z, 5); return bake(g).solid; })();
  function syncTown() {
    const s = sim.state, sig = s.bld.map((b) => b.uid + b.type).join() + '|' + s.wagons; if (sig === shape) return; shape = sig;
    const ids = new Map(s.bld.map((b) => [b.uid, b.type])); for (const [uid, o] of live) if (ids.get(uid) !== o.type) { town.remove(o.g); live.delete(uid); }
    for (const b of s.bld) if (!live.has(b.uid)) {
      const g = new THREE.Group(), body = make(b.type), [x, z] = centreOf(b), y = levelAt(b.type, b.ix, b.iz, b.rot); g.position.set(x, y, z); g.rotation.y = b.rot * Math.PI / 2; g.add(body);
      const poles = new THREE.Group(), B = BLD[b.type]; if (!isField(b.type)) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = new THREE.Mesh(frameGeo, SOLID); p.scale.set(0.6, 1.1, 0.6); p.position.set(sx * (B.w - 0.4), 0, sz * (B.d - 0.4)); p.castShadow = true; poles.add(p); } g.add(poles);
      town.add(g); live.set(b.uid, { type: b.type, g, body, poles, pop: b.prog >= 1 ? 1 : -1, y, smoke: isField(b.type) ? [] : model(b.type).smoke.map((q) => new THREE.Vector3(...q).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position).toArray()) });
    }
    for (const w of wagons) town.remove(w); wagons = []; const [cx, cz] = centreOf(s.bld[0]); [[-3, 0, 0.12], [3, -0.4, -0.15], [0, -3, 1.6]].slice(0, s.wagons).forEach(([x, z, r]) => { const w = stamp(model('wagon').t); w.position.set(cx + x, heightAt(cx + x, cz + z), cz + z); w.rotation.y = r; town.add(w); wagons.push(w); });
    grass.sync(sim.occupied); animals.moveOxen(sim.occupied);
  }
  const tmpC = new THREE.Color();
  function animateTown(t, dt, moving) {
    const s = sim.state, pts = [];
    for (const b of s.bld) { const o = live.get(b.uid); if (!o) continue;
      if (b.prog < 1) { o.body.scale.y = 0.06 + 0.94 * b.prog; o.poles.visible = true; }
      else { if (o.pop < 0) o.pop = 0; o.poles.visible = false; if (o.pop < 1) { o.pop = Math.min(1, o.pop + dt * 2.2); const u = o.pop - 1, k = 1 + 2.7 * u * u * u + 1.7 * u * u; o.body.scale.set(0.85 + 0.15 * k, Math.max(0.05, 0.7 + 0.3 * k), 0.85 + 0.15 * k); } else o.body.scale.set(1, 1, 1);
        if (o.smoke.length && (b.type === 'camp' || BLD[b.type].beds || s.ppl.some((p) => p.job === b.uid))) pts.push(...o.smoke); }
      const d = o.body.userData.dyn, on = moving && s.ppl.some((p) => p.job === b.uid && p.act === 'hammer'); if (d.turn && on) d.turn.rotation.y -= dt * 0.7; if (d.wheel && moving && b.prog >= 1) d.wheel.rotation.x += dt * 0.8;
      if (o.body.userData.crop) { const { crop, mat } = o.body.userData, tree = b.type === 'orchard', grown = b.stage === 'ripe' ? 1 : b.stage === 'grow' ? b.p : 0, left = b.stage === 'ripe' ? clamp(b.left / (CROP[BLD[b.type].crop].yield * 0.9), 0.15, 1) : 1;
        crop.visible = b.prog >= 1 && (tree || b.stage !== 'fallow'); crop.scale.set(1, tree ? 1 : (0.1 + 0.9 * grown) * (b.type === 'veg' ? 1 : lerp(0.35, 1, left)), 1); const L = LOOK[b.type]; tmpC.set(L[0]).lerp(new THREE.Color(L[1]), b.stage === 'ripe' ? 1 : sstep(0.6, 1, grown) * 0.6); if (tree) tmpC.lerp(new THREE.Color(0x9a8250), uDry.value * 0.7); if (b.dmg) tmpC.lerp(new THREE.Color(0x7a6238), b.dmg * 0.6); mat.color.copy(tmpC).multiplyScalar(1.05); }
    }
    pts.sort((a, b) => Math.hypot(a[0] - cur.x, a[2] - cur.z) - Math.hypot(b[0] - cur.x, b[2] - cur.z)); smoke.update(pts, t);
  }

  /* ---------- placing and selecting ---------- */
  const ghostRoot = new THREE.Group(); scene.add(ghostRoot); let ghost = null, ghostKey = '';
  const okMat = new THREE.MeshBasicMaterial({ color: 0x6fd06a, transparent: true, opacity: 0.38, depthWrite: false });
  function setGhost(g) {
    ghost = g; ghostRoot.visible = !!g; if (!g) return; const B = BLD[g.type];
    if (ghostKey !== g.type) { ghostRoot.clear(); const body = make(g.type); if (body.userData.mat) body.userData.mat.color.set(LOOK[g.type][0]); const box = new THREE.Mesh(new THREE.BoxGeometry(B.w * CS, 0.6, B.d * CS), okMat); box.position.y = 0.2; ghostRoot.add(body, box); ghostKey = g.type; }
    const [x, z] = centreOf(g); ghostRoot.position.set(x, levelAt(g.type, g.ix, g.iz, g.rot) + 0.05, z); ghostRoot.rotation.y = g.rot * Math.PI / 2; okMat.color.set(g.why ? 0xe0503c : 0x6fd06a);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 5; scene.add(ring);
  function setSelected(uid) { const b = sim && sim.state.bld.find((o) => o.uid === uid); ring.visible = !!b; if (!b) return; const [x, z] = centreOf(b), { w, d } = dims(b.type, b.rot); ring.position.set(x, live.get(uid) ? live.get(uid).y + 0.3 : 0.4, z); ring.scale.setScalar(Math.hypot(w, d) * CS * 0.55); }

  /* ---------- camera ---------- */
  const cam = { x: 0, z: 6, yaw: 0.35, dist: 46 }, cur = { ...cam, dist: 120, y: 0 }, LIM = 60;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(cx, cy_) { const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -(((cy_ - r.top) / r.height) * 2 - 1)); ray.setFromCamera(ndc, camera); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.02) return null; let h = 0, x = 0, z = 0; for (let k = 0; k < 5; k++) { const t = (h - o.y) / d.y; x = o.x + d.x * t; z = o.z + d.z * t; h = heightAt(x, z); } return { x, z }; }
  function moveCam(dt) { const k = Math.min(1, dt * 7); for (const q of ['x', 'z', 'yaw', 'dist']) cur[q] += (cam[q] - cur[q]) * k; cur.y += (heightAt(cur.x, cur.z) - cur.y) * Math.min(1, dt * 5); const pitch = 0.5 + 0.42 * sstep(14, 110, cur.dist), c = Math.cos(pitch) * cur.dist; camera.position.set(cur.x + Math.sin(cur.yaw) * c, cur.y + Math.sin(pitch) * cur.dist, cur.z + Math.cos(cur.yaw) * c); camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 1.5); camera.lookAt(cur.x, cur.y + 1, cur.z); }

  /* ---------- input ---------- */
  const ptr = new Map(); let pinch = null, dragGhost = false; const on = (t, f, o) => canvas.addEventListener(t, f, o);
  const overGhost = (p) => { if (!ghost || !p) return false; const [x, z] = centreOf(ghost), { w, d } = dims(ghost.type, ghost.rot); return Math.abs(p.x - x) < w + 2 && Math.abs(p.z - z) < d + 2; };
  on('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, btn: e.button }); if (ptr.size === 1) dragGhost = overGhost(pick(e.clientX, e.clientY)); else if (ptr.size === 2) { dragGhost = false; const [a, b] = [...ptr.values()]; a.moved = b.moved = true; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; } });
  on('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x; if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) p.moved = true;
    if (ptr.size === 1 && p.moved) { if (dragGhost) { const g = pick(e.clientX, e.clientY); if (g) opts.onGhost && opts.onGhost(g.x, g.z); } else if (p.btn === 2 || e.shiftKey) cam.yaw -= dx * 0.006; else { const a = pick(p.x, p.y), b = pick(e.clientX, e.clientY); if (a && b) { cam.x = clamp(cam.x + clamp(a.x - b.x, -12, 12), -LIM, LIM); cam.z = clamp(cam.z + clamp(a.z - b.z, -12, 12), -LIM, LIM); cur.x = cam.x; cur.z = cam.z; moveCam(0); } } }
    p.x = e.clientX; p.y = e.clientY; if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), da = Math.atan2(Math.sin(an - pinch.a), Math.cos(an - pinch.a)); cam.dist = clamp(cam.dist * (pinch.d / Math.max(1, d)), 12, 130); cam.yaw += da; pinch = { d, a: an }; } });
  const end = (e) => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (!ptr.size && !p.moved && e.type === 'pointerup') { const g = pick(e.clientX, e.clientY); if (g) opts.onTap && opts.onTap(g.x, g.z); } if (ptr.size < 2) pinch = null; if (!ptr.size) dragGhost = false; };
  on('pointerup', end); on('pointercancel', end); on('contextmenu', (e) => e.preventDefault()); on('wheel', (e) => { e.preventDefault(); cam.dist = clamp(cam.dist * (1 + e.deltaY * 0.0012), 12, 130); }, { passive: false });

  /* ---------- daylight ---------- */
  let day = 0.16; const A = new THREE.Color(), B2 = new THREE.Color(), mix = (a, b, k) => A.set(a).lerp(B2.set(b), k);
  function light(dt, moving) {
    if (moving) day = (day + dt / DAY) % 1; const up = day < 0.78, haze = dangers.haze, u = up ? day / 0.78 : (day - 0.78) / 0.22, el = Math.sin(u * Math.PI), dayK = up ? sstep(0, 0.28, el) : 0, gold = up ? 1 - sstep(0.12, 0.62, el) : 0, night = up ? 1 - sstep(0, 0.14, el) : 1;
    const az = lerp(-1.25, 1.25, u), e = up ? 0.2 + el * 0.8 : 0.75; const dir = new THREE.Vector3(Math.sin(az) * Math.cos(e), Math.sin(e), -0.45 * Math.cos(e) + 0.05).normalize();
    sun.color.copy(up ? mix(0xffa45c, 0xfff2dc, sstep(0.05, 0.6, el)) : mix(0x8fa8e8, 0x8fa8e8, 0)); sun.intensity = up ? 0.4 + 2.9 * sstep(0, 0.3, el) : 0.4 + 0.75 * sstep(0, 0.5, el);
    hemi.color.copy(mix(0x6a80b8, 0xcfe2f4, dayK)); hemi.groundColor.copy(mix(0x3a3c4c, uDry.value > 0.5 ? 0xa08a58 : 0x8a8a50, dayK)); hemi.intensity = 1.35 + 0.15 * dayK; renderer.toneMappingExposure = 1.02 + night * 0.3;
    uSky.top.value.copy(mix(0x16223f, 0x4f8fc8, dayK)); uSky.low.value.copy(mix(0x3a4666, 0xdfe6dc, dayK)).lerp(B2.set(0xf0a868), gold * (up ? sstep(0, 0.1, el) : 0) * 0.75); uSky.sun.value.copy(dir); uSky.glow.value.copy(sun.color).multiplyScalar(up ? 1 : 0.3); uSky.night.value = night; uSky.low.value.lerp(B2.set(0xb8885a), haze * 0.55); uSky.top.value.lerp(B2.set(0x8a6a50), haze * 0.4); scene.fog.color.copy(uSky.low.value);
    const g = 0.75 + 1.9 * Math.max(night, gold * 0.5); GLOW.color.setScalar(g);
    const ext = clamp(cur.dist * 1.05, 26, 100), sc = sun.shadow.camera; if (Math.abs(sc.right - ext) > 4) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 20; sc.far = 420; sc.updateProjectionMatrix(); }
    const st = (2 * ext) / sun.shadow.mapSize.x * 4, tx = Math.round(cur.x / st) * st, tz = Math.round(cur.z / st) * st; sun.target.position.set(tx, 0, tz); sun.position.set(tx, 0, tz).addScaledVector(dir, 200); sky.position.set(camera.position.x, 0, camera.position.z);
  }

  /* ---------- loop ---------- */
  let last = performance.now(), tt = 0, run = true, fps = 60; const dryFor = (s) => { const m = (s.t / MONTH) % 12; return m < 1.5 ? 0.6 - m * 0.4 : m < 6 ? 0 : m < 9 ? (m - 6) / 3 : 1; };
  function frame(now) {
    if (!run) return; requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; fps += (1 / Math.max(dt, 0.001) - fps) * 0.05;
    const speed = opts.speed ? opts.speed() : 1, moving = speed > 0 && sim && !sim.state.ask && !sim.state.over; if (moving) tt += dt * (1 + (speed - 1) * 0.35);
    if (sim) { if (moving) for (let left = dt * speed; left > 0; left -= 0.07) sim.step(Math.min(0.07, left)); uDry.value += (dryFor(sim.state) * 0.92 + (sim.state.drought > 0 ? 0.3 : 0) * (1 - dryFor(sim.state)) - uDry.value) * Math.min(1, dt * 2); syncTown(); animateTown(tt, moving ? dt * Math.min(speed, 2) : 0, moving); nodes.sync(sim.state.nodes, dt); const guests = caravans.update(sim.state, tt, moving ? dt * speed : 0); const help = sim.state.help; people.update(guests.length || help.length ? [...sim.state.ppl, ...help, ...guests] : sim.state.ppl, tt, moving); dangers.update(sim.state, tt, moving ? dt * speed : 0, camera); animals.update(sim.state, tt, moving ? dt : 0, sim.occupied); }
    uTime.value += dt; river.userData.tick(dt); if (ring.visible) ring.material.opacity = 0.7 + Math.sin(now * 0.005) * 0.25;
    moveCam(dt); light(dt, moving); renderer.render(scene, camera);
  }
  setQuality('high'); requestAnimationFrame(frame);
  return {
    setSim(s) { sim = s; shape = ''; for (const o of live.values()) town.remove(o.g); live.clear(); caravans.clear(); nodes.reset(); syncTown(); uDry.value = dryFor(s.state); }, setGhost, setSelected, setQuality, resetCam() { Object.assign(cam, { x: 0, z: 6, yaw: 0.35, dist: 46 }); }, zoom(k) { cam.dist = clamp(cam.dist * k, 12, 130); }, turn(a) { cam.yaw += a; }, focus(x, z, d) { cam.x = clamp(x, -LIM, LIM); cam.z = clamp(z, -LIM, LIM); if (d) cam.dist = d; },
    get target() { return { x: cur.x, z: cur.z }; }, get fps() { return fps; }, get info() { return renderer.info.render; }, setDay(d) { day = d; }, dispose() { run = false; ro.disconnect(); renderer.dispose(); },
    traderAt: (x, z) => caravans.at(x, z),
    personAt(x, z) { let best = null, bd = 1.3; for (const p of sim.state.ppl) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best; },
    nodeAt(x, z) { let best = null, bd = 2.4; for (const n of NODES) { if (sim.state.nodes[n.id] < 1) continue; const [a, b] = nodePos(n, sim.state.t), d = Math.hypot(a - x, b - z) - (n.type === 'game' ? 5 : 0); if (d < bd) { bd = d; best = n; } } return best; },
  };
}
