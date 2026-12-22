// The 3D world: renderer, sky, lights, post-processing, camera, input, items, ghost, crowd, fireworks and the walkthrough.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GRID, ENTRANCE, GATE, PUTT, SCALE } from '../engine/map.js';
import { ITEM } from '../engine/catalog.js';
import { centreOf, cellsOf, dims, evaluate } from '../engine/game.js';
import { initTextures, bulbs, PAL, rnd, T } from './kit.js';
import { buildModel } from './models.js';
import { paintGround, makeTerrainMesh, makeBuildings, makeTrees3D, makeGate, makePutt } from './scenery.js';
import { createCrowd } from './crowd.js';
import { pathLength, pointAt, GATE_OUTSIDE, GATE_INSIDE } from '../engine/path.js';

const MD = new THREE.Vector3(-0.45, 0.6, -0.66).normalize();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function makeSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;
 float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
  vec3 c=mix(vec3(.17,.15,.22),vec3(.03,.06,.17),smoothstep(0.,.28,y));c=mix(c,vec3(.01,.02,.065),smoothstep(.22,.95,y));
  c+=vec3(.35,.17,.07)*pow(1.-y,9.)*.5;
  vec3 p=d*190.;vec3 id=floor(p);vec3 f=fract(p)-.5;float r=h(id);vec3 o=vec3(h(id+1.7),h(id+3.1),h(id+5.3))-.5;
  float st=smoothstep(.2,0.,length(f-o*.6))*step(.955,r)*smoothstep(.02,.35,d.y);c+=vec3(.85,.92,1.)*st*(.6+r*3.);
  float band=exp(-pow(dot(d,normalize(vec3(.4,.35,-.85))),2.)*60.);c+=vec3(.08,.1,.18)*band*smoothstep(.1,.5,d.y);
  vec3 md=normalize(vec3(-.45,.6,-.66));float m=dot(d,md);
  c+=vec3(1.,.96,.84)*smoothstep(.9988,.9993,m)*7.;c+=vec3(.45,.55,.95)*pow(max(m,0.),70.)*.45+vec3(.2,.26,.5)*pow(max(m,0.),9.)*.14;
  gl_FragColor=vec4(c,1.);}`,
  }));
}

export function createWorld(canvas, site, opts = {}) {
  initTextures();
  const coarse = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.7;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x161c34, 0.0026);
  const camera = new THREE.PerspectiveCamera(40, 1, 1.5, 3000);
  scene.add(makeSky());
  { const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(makeSky());
    for (const [x, y, z, c, s] of [[0, 300, 600, 0xffb060, 120], [-500, 200, -300, 0xff6050, 100], [500, 250, -350, 0xffe080, 100]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(4) })); m.position.set(x, y, z); es.add(m); }
    scene.environment = pm.fromScene(es, 0.03).texture; }
  scene.add(new THREE.HemisphereLight(0x6f86d8, 0x2a3a2c, 1.5));
  const moon = new THREE.DirectionalLight(0xa8bcff, 2.6); moon.castShadow = true; const EXT = 100;
  Object.assign(moon.shadow.camera, { left: -EXT, right: EXT, top: EXT, bottom: -EXT, near: 10, far: 420 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.12; scene.add(moon, moon.target);

  /* scenery */
  const groundTex = paintGround(site, !coarse), { mesh: terrain, far } = makeTerrainMesh(site, groundTex); scene.add(terrain, far);
  makeBuildings(site, scene); makeTrees3D(site, scene); makeGate(site, scene); const putt = makePutt(site, scene);
  { // distant tree line so the horizon is not bare
    const g = new THREE.IcosahedronGeometry(1, 1), im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x1b3a22, roughness: 1 }), 260), m = new THREE.Matrix4();
    for (let i = 0; i < 260; i++) { const a = rnd(6.283), r = (300 + rnd(150)) * SCALE, s = rnd(14, 30); m.compose(new THREE.Vector3(Math.cos(a) * r - 20 * SCALE, -2 + s * 0.4, Math.sin(a) * r - 20 * SCALE), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.2, s)); im.setMatrixAt(i, m); } scene.add(im); }

  /* items */
  const itemsRoot = new THREE.Group(); scene.add(itemsRoot);
  const live = new Map(); let curState = { items: [] };
  const groundAvg = (type, ix, iz, rot) => { let s = 0, n = 0; for (const [i, j] of cellsOf(type, ix, iz, rot)) { const [x, z] = site.cellCentre(i, j); s += site.terrain.heightAt(x, z); n++; } return s / n; };
  function placeGroup(g, it) { const [cx, cz] = centreOf(site, it.type, it.ix, it.iz, it.rot); g.position.set(cx, groundAvg(it.type, it.ix, it.iz, it.rot), cz); g.rotation.y = it.rot * Math.PI / 2; }
  function syncItems(state) {
    curState = state; const ids = new Set(state.items.map((i) => i.uid));
    for (const [uid, o] of live) if (!ids.has(uid)) { itemsRoot.remove(o.group); live.delete(uid); }
    for (const it of state.items) {
      const sig = `${it.ix},${it.iz},${it.rot}`, ex = live.get(it.uid);
      if (!ex) { const m = buildModel(it.type); placeGroup(m.group, it); m.group.userData.pop = 0; itemsRoot.add(m.group); live.set(it.uid, { ...m, sig, it }); }
      else if (ex.sig !== sig) { placeGroup(ex.group, it); ex.sig = sig; ex.it = it; }
    }
    bulbs.prune(scene); crowd.setItems(state.items, state);
    const ev = evaluate(state); crowd.setCount(Math.round(Math.min(ev.guests / 7, caps.crowd)));
  }

  /* ghost and selection */
  const ghostRoot = new THREE.Group(); scene.add(ghostRoot); let ghost = null, ghostModel = null, ghostType = null, ghostBox = null, ghostSig = '';
  function setGhost(g) {
    ghost = g;
    if (!g) { ghostRoot.visible = false; return; }
    ghostRoot.visible = true;
    if (g.type !== ghostType) { if (ghostModel) { ghostRoot.remove(ghostModel.group); bulbs.prune(scene); } ghostModel = buildModel(g.type); ghostRoot.add(ghostModel.group); ghostType = g.type; ghostSig = ''; }
    const it = ITEM[g.type], sig = it.w + 'x' + it.d;
    if (sig !== ghostSig) { if (ghostBox) ghostRoot.remove(ghostBox); ghostBox = new THREE.Mesh(new THREE.BoxGeometry(it.w * GRID.cs, 0.5, it.d * GRID.cs), new THREE.MeshBasicMaterial({ color: 0x40ff80, transparent: true, opacity: 0.35, depthWrite: false })); ghostRoot.add(ghostBox); ghostSig = sig; }
    const [cx, cz] = centreOf(site, g.type, g.ix, g.iz, g.rot), y = groundAvg(g.type, g.ix, g.iz, g.rot);
    ghostModel.group.position.set(cx, y, cz); ghostModel.group.rotation.y = g.rot * Math.PI / 2; ghostBox.position.set(cx, y + 0.35, cz); ghostBox.rotation.y = ghostModel.group.rotation.y;
    ghostBox.material.color.set(g.ok ? 0x40ff80 : 0xff4a40);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.85, 0.3).multiplyScalar(2), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  let selected = null;
  function setSelected(uid) { selected = uid; const o = live.get(uid); if (!o) { ring.visible = false; return; } const dm = dims(o.it.type, o.it.rot), r = Math.max(dm.w, dm.d) * GRID.cs * 0.62; ring.scale.setScalar(r); ring.position.copy(o.group.position); ring.position.y += 0.25; ring.visible = true; }

  /* the visitor's walking line, drawn flat on the ground */
  const PACE = 2.6, HOLD = 2;
  const pathRoot = new THREE.Group(); scene.add(pathRoot);
  const lineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.72, 0.2).multiplyScalar(1.6), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const startMat = lineMat.clone(); startMat.color.setRGB(0.3, 1.6, 0.6);
  const dotGeo = new THREE.CircleGeometry(1.3, 20); dotGeo.rotateX(-Math.PI / 2);
  let path = [];
  function setPath(p) {
    path = p;
    for (const m of [...pathRoot.children]) { pathRoot.remove(m); if (m.geometry !== dotGeo) m.geometry.dispose(); }
    const L = pathLength(path);
    if (L > 0) {
      const n = Math.ceil(L), pos = [], idx = [];
      for (let k = 0; k <= n; k++) {
        const s = (L * k) / n, [x, z] = pointAt(path, s), [ax, az] = pointAt(path, s - 0.5), [bx, bz] = pointAt(path, s + 0.5);
        const len = Math.hypot(bx - ax, bz - az) || 1, ox = (-(bz - az) / len) * 0.6, oz = ((bx - ax) / len) * 0.6;
        for (const side of [1, -1]) { const px = x + ox * side, pz = z + oz * side; pos.push(px, site.terrain.heightAt(px, pz) + 0.3, pz); }
        if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      pathRoot.add(new THREE.Mesh(g, lineMat));
    }
    path.forEach(([x, z], i) => { const d = new THREE.Mesh(dotGeo, i ? lineMat : startMat); d.position.set(x, site.terrain.heightAt(x, z) + 0.35, z); pathRoot.add(d); });
  }

  /* crowd, fireworks */
  const caps = { crowd: coarse ? 70 : 150 };
  const crowd = createCrowd(scene, site);
  const FWN = 3, FWP = 140, fw = []; let fwOn = true;
  for (let b = 0; b < FWN; b++) { const pos = new Float32Array(FWP * 3), col = new Float32Array(FWP * 3), vel = new Float32Array(FWP * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: T.glow, size: 4, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); pts.frustumCulled = false; scene.add(pts); fw.push({ pos, col, vel, geo, age: 99, life: 3, c: [1, 1, 1], next: b * 1.3 + 2 }); }
  const flash = new THREE.PointLight(0xffffff, 0, 400, 2); scene.add(flash);
  function burst(f) { f.age = 0; const o = [rnd(-140, 140), rnd(60, 100), rnd(-260, -190)]; f.c = PAL[(Math.random() * 5) | 0]; const sp = rnd(18, 28), ring_ = Math.random() < 0.4;
    for (let i = 0; i < FWP; i++) { const a = rnd(6.283), e = ring_ ? 1.5708 : Math.acos(rnd(-1, 1)), s = ring_ ? sp : sp * rnd(0.7, 1); f.vel.set([Math.sin(e) * Math.cos(a) * s, ring_ ? Math.sin(a) * s * 0.8 : Math.cos(e) * s, Math.sin(e) * Math.sin(a) * s * (ring_ ? 0.4 : 1)], i * 3); f.pos.set(o, i * 3); }
    flash.position.set(o[0], o[1], o[2]); flash.color.setRGB(f.c[0], f.c[1], f.c[2]); flash.userData.t = 0; }
  function updateFW(t, dt) {
    for (const f of fw) { if (fwOn && t > f.next && f.age > f.life) { burst(f); f.next = t + rnd(2.5, 5.5); }
      if (f.age <= f.life) { f.age += dt; const k = f.age / f.life, fade = Math.pow(Math.max(0, 1 - k), 1.6);
        for (let i = 0; i < FWP; i++) { const v = f.vel; v[i * 3] *= 1 - dt * 0.9; v[i * 3 + 1] = v[i * 3 + 1] * (1 - dt * 0.9) - dt * 6; v[i * 3 + 2] *= 1 - dt * 0.9; f.pos[i * 3] += v[i * 3] * dt; f.pos[i * 3 + 1] += v[i * 3 + 1] * dt; f.pos[i * 3 + 2] += v[i * 3 + 2] * dt; const tw = 0.85 + 0.15 * Math.sin(t * 6 + i * 5); f.col[i * 3] = f.c[0] * fade * 2 * tw; f.col[i * 3 + 1] = f.c[1] * fade * 2 * tw; f.col[i * 3 + 2] = f.c[2] * fade * 2 * tw; }
        f.geo.attributes.position.needsUpdate = f.geo.attributes.color.needsUpdate = true; }
      else if (f.col[0] !== 0 || f.col[1] !== 0) { f.col.fill(0); f.geo.attributes.color.needsUpdate = true; } }
    const ft = flash.userData.t; if (ft !== undefined) { flash.userData.t += dt; const k = flash.userData.t; flash.intensity = Math.max(0, Math.min(k / 0.15, 1) * Math.exp(-k * 2.2)) * 60000; }
  }

  /* post-processing */
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.9, 0.55, 0.85);
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uAsp: { value: 1 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uAsp;varying vec2 vUv;
 void main(){vec2 c=vUv-.5;c.x*=uAsp;float d=dot(c,c);vec2 o=c*d*.01;vec3 col=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
 col*=1.-smoothstep(.1,.75,d)*.55;float l=dot(col,vec3(.299,.587,.114));col=mix(col*vec3(.9,.98,1.12),col*vec3(1.06,1.,.9),smoothstep(.04,.5,l));gl_FragColor=vec4(col,1.);}` });
  comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(grade); comp.addPass(new OutputPass());
  let quality = 'med';
  function setQuality(q) {
    quality = q; const pr = q === 'low' ? 1 : Math.min(devicePixelRatio || 1, q === 'med' ? 1.5 : 2); renderer.setPixelRatio(pr); comp.setPixelRatio(pr);
    moon.castShadow = q !== 'low'; const ms = q === 'high' ? 2048 : 1024; moon.shadow.mapSize.set(ms, ms); if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; }
    bloom.enabled = q !== 'low'; bloom.strength = q === 'high' ? 0.9 : 0.75; caps.crowd = q === 'low' ? 45 : coarse || q === 'med' ? 90 : 160; resize(); crowd.setCount(Math.round(Math.min(evaluate(curState).guests / 7, caps.crowd)));
  }
  function resize() { const r = canvas.getBoundingClientRect(), wd = Math.max(2, r.width), ht = Math.max(2, r.height); renderer.setSize(wd, ht, false); comp.setSize(wd, ht); camera.aspect = wd / ht; camera.updateProjectionMatrix(); grade.uniforms.uAsp.value = wd / ht; }
  new ResizeObserver(resize).observe(canvas);

  /* camera */
  const cam = { x: -20 * SCALE, z: -10 * SCALE, yaw: 0, dist: 470 * SCALE }, cur = { ...cam, y: 0 };
  let mode = 'build';
  const minX = GRID.x0 + 30, maxX = GRID.x0 + GRID.nx * GRID.cs - 30, minZ = GRID.z0 + 30, maxZ = GRID.z0 + GRID.nz * GRID.cs - 30;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1)); ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.01) return null; let h = 0, t = 0, px = 0, pz = 0;
    for (let k = 0; k < 4; k++) { t = (h - o.y) / d.y; px = o.x + d.x * t; pz = o.z + d.z * t; h = site.terrain.heightAt(px, pz); }
    return { x: px, z: pz };
  }
  const itemAt = (x, z) => { const [ci, cj] = site.cellAt(x, z); for (const it of curState.items) for (const [i, j] of cellsOf(it.type, it.ix, it.iz, it.rot)) if (i === ci && j === cj) return it.uid; return null; };
  const inGhost = (p) => { if (!ghost) return false; const [cx, cz] = centreOf(site, ghost.type, ghost.ix, ghost.iz, ghost.rot), dm = dims(ghost.type, ghost.rot); return Math.abs(p.x - cx) < dm.w * GRID.cs * 0.5 + 3 && Math.abs(p.z - cz) < dm.d * GRID.cs * 0.5 + 3; };

  // walkthrough
  let walkLook = 0, walkPitch = 0, walkT = 0, route = null, lastStop = -1, heading = null, paused = false;
  function buildRoute() {
    const len = pathLength(path);
    if (len >= 2) return { line: path, len, total: len / PACE + HOLD };
    const stops = [], gate = ENTRANCE.pos, start = { p: GATE_INSIDE, look: [gate[0] + 20, gate[1] - 30], name: 'Welcome to LIGGIEfees', dwell: 3.5 };
    stops.push({ p: GATE_OUTSIDE, look: [GATE.x, GATE.z], lookY: 4.5, name: 'Welcome to LIGGIEfees', dwell: 3.5 }, start);
    const pool_ = curState.items.filter((i) => ITEM[i.type].cat !== 'services' || i.type === 'toilets' ? ITEM[i.type].cat !== 'services' : false).map((it) => { const [x, z] = centreOf(site, it.type, it.ix, it.iz, it.rot); return { it, x, z }; });
    let curP = start.p, rest = pool_.slice();
    while (rest.length && stops.length < 12) { rest.sort((a, b) => Math.hypot(a.x - curP[0], a.z - curP[1]) - Math.hypot(b.x - curP[0], b.z - curP[1])); const n = rest.shift(), d = ITEM[n.it.type], dm = dims(n.it.type, n.it.rot), reach = Math.max(dm.w, dm.d) * GRID.cs * 0.5 + 6, ang = n.it.rot * Math.PI / 2 + rnd(-0.4, 0.4);
      const sx = n.x + Math.sin(ang) * reach, sz = n.z + Math.cos(ang) * reach; stops.push({ p: [sx, sz], look: [n.x, n.z], lookY: Math.min(6, 1 + dm.w * 0.5), name: d.name, dwell: 5 }); curP = [sx, sz]; }
    if (stops.length < 4) { const pc = PUTT.poly.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]); stops.push({ p: [pc[0] - 5, pc[1] + 30 * SCALE], look: pc, lookY: 1.5, name: 'The putt-putt course', dwell: 5 }, { p: [-60 * SCALE, 20 * SCALE], look: [-60 * SCALE, -40 * SCALE], lookY: 3, name: 'The lawn', dwell: 5 }, { p: [10 * SCALE, -75 * SCALE], look: [40 * SCALE, -125 * SCALE], lookY: 5, name: 'The church and school hall', dwell: 5 }); }
    let tt = 0; stops.forEach((s, i) => { const prev = i ? stops[i - 1] : { p: gate }, L = Math.hypot(s.p[0] - prev.p[0], s.p[1] - prev.p[1]); s.travel = i ? Math.max(3, L / 2.6) : 0; s.t0 = tt; tt += s.travel; s.t1 = tt; tt += s.dwell; s.end = tt; });
    return { stops, total: tt };
  }
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  // Walk the drawn line at a steady pace, looking a few metres ahead so corners turn gently.
  function lineCam(dt) {
    walkT += paused ? 0 : dt;
    const { line, len, total } = route, s = Math.min(len, (walkT % total) * PACE), walking = s < len;
    const [px, pz] = pointAt(line, s);
    let [ax, az] = pointAt(line, s + 6), [bx, bz] = pointAt(line, s);
    if (Math.hypot(ax - bx, az - bz) < 1) { [ax, az] = pointAt(line, len); [bx, bz] = pointAt(line, len - 6); }
    const want = Math.atan2(ax - bx, az - bz);
    if (heading === null || s < 0.2) heading = want; else heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 3);
    const ang = heading + walkLook, y = site.terrain.heightAt(px, pz) + 1.65 + (walking ? Math.sin(walkT * 6) * 0.04 : 0);
    camera.position.set(px, y, pz); camera.lookAt(px + Math.sin(ang) * 10, y + 0.6 + walkPitch * 10, pz + Math.cos(ang) * 10);
    let name = '', best = 14;
    for (const it of curState.items) { const [x, z] = centreOf(site, it.type, it.ix, it.iz, it.rot), d = Math.hypot(x - px, z - pz); if (d < best) { best = d; name = ITEM[it.type].name; } }
    if (name && name !== lastStop) { lastStop = name; opts.onStop && opts.onStop(name); }
    if (!paused) walkLook *= 1 - Math.min(1, dt * 0.3);
  }
  function walkCam(dt) {
    if (route.line) return lineCam(dt);
    walkT += paused ? 0 : dt; const T_ = walkT % route.total, st = route.stops; let i = st.findIndex((s) => T_ < s.end); if (i < 0) i = st.length - 1; const s = st[i], prev = i ? st[i - 1] : s;
    const travelling = T_ < s.t1 && i > 0, u = travelling ? sstep(0, 1, (T_ - s.t0) / s.travel) : 1;
    const px = prev.p[0] + (s.p[0] - prev.p[0]) * u, pz = prev.p[1] + (s.p[1] - prev.p[1]) * u;
    const sway = travelling ? 0 : Math.sin((T_ - s.t1) * 0.5) * 0.25;
    const ly = s.lookY ?? 2, plY = prev.lookY ?? 2, lx = (prev.look[0] + (s.look[0] - prev.look[0]) * u), lz = (prev.look[1] + (s.look[1] - prev.look[1]) * u);
    eye.set(px, site.terrain.heightAt(px, pz) + 1.65 + (travelling ? Math.sin(walkT * 6) * 0.04 : 0), pz);
    look.set(lx, site.terrain.heightAt(lx, lz) + plY + (ly - plY) * u, lz);
    const dx = look.x - eye.x, dz = look.z - eye.z, L = Math.hypot(dx, dz) || 1, ang = Math.atan2(dx, dz) + sway + walkLook;
    camera.position.copy(eye); camera.lookAt(eye.x + Math.sin(ang) * L, look.y + walkPitch * L, eye.z + Math.cos(ang) * L);
    if (i !== lastStop && i > 0 && !travelling) { lastStop = i; opts.onStop && opts.onStop(s.name); } else if (travelling) lastStop = -1;
    if (!paused) walkLook *= 1 - Math.min(1, dt * 0.3);
  }
  const target = new THREE.Vector3();
  function buildCam(dt) {
    const k = Math.min(1, dt * 7); cur.x += (cam.x - cur.x) * k; cur.z += (cam.z - cur.z) * k; cur.yaw += (cam.yaw - cur.yaw) * k; cur.dist += (cam.dist - cur.dist) * k;
    const ty = site.terrain.heightAt(cur.x, cur.z); cur.y += (ty - cur.y) * Math.min(1, dt * 5);
    const pitch = 0.6 + 0.55 * sstep(40, 320, cur.dist), d = cur.dist, cp = Math.cos(pitch);
    camera.position.set(cur.x + Math.sin(cur.yaw) * cp * d, cur.y + Math.sin(pitch) * d, cur.z + Math.cos(cur.yaw) * cp * d); target.set(cur.x, cur.y + 1, cur.z); camera.lookAt(target);
  }

  /* input */
  const ptr = new Map(); let dragGhost = false, pinch = null;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, btn: e.button });
    if (ptr.size === 1) { const p = pick(e.clientX, e.clientY); dragGhost = !!(mode === 'build' && p && inGhost(p)); }
    else if (ptr.size === 2) { dragGhost = false; const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) p.moved = true;
    if (ptr.size === 1 && p.moved) {
      if (mode === 'walk') { walkLook += dx * 0.004; walkPitch = clamp(walkPitch + dy * 0.002, -0.4, 0.4); }
      else if (dragGhost) { const g = pick(e.clientX, e.clientY); if (g) opts.onGhostDrag && opts.onGhostDrag(g.x, g.z); }
      else if (p.btn === 2 || e.shiftKey) { cam.yaw -= dx * 0.006; }
      else { const a = pick(p.x, p.y), b = pick(e.clientX, e.clientY); if (a && b) { cam.x = clamp(cam.x + a.x - b.x, minX, maxX); cam.z = clamp(cam.z + a.z - b.z, minZ, maxZ); cur.x = cam.x; cur.z = cam.z; } }
    }
    p.x = e.clientX; p.y = e.clientY;
    if (ptr.size === 2 && pinch && mode === 'build') { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x); cam.dist = clamp(cam.dist * (pinch.d / d), 22, 560); let da = an - pinch.a; da = Math.atan2(Math.sin(da), Math.cos(da)); cam.yaw += da; pinch = { d, a: an }; }
  });
  const end = (e) => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (ptr.size === 0 && !p.moved && performance.now() - p.t < 600 && e.type === 'pointerup' && mode === 'build') { const g = pick(e.clientX, e.clientY); if (g) opts.onTap && opts.onTap({ x: g.x, z: g.z, uid: itemAt(g.x, g.z) }); } if (ptr.size < 2) pinch = null; if (ptr.size === 0) dragGhost = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (mode === 'build') cam.dist = clamp(cam.dist * (1 + e.deltaY * 0.0012), 22, 560); }, { passive: false });

  /* loop */
  let last = performance.now(), tt = 0, fps = 60, running = true, popT = 0;
  const snap = (v, s) => Math.floor(v / s) * s;
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; tt += dt; fps += (1 / Math.max(dt, 0.001) - fps) * 0.05;
    bulbs.paint(tt); putt.tick(tt);
    for (const o of live.values()) { if (o.tick) o.tick(tt, dt); const g = o.group, p = g.userData.pop; if (p !== undefined && p < 1) { g.userData.pop = Math.min(1, p + dt * 2.2); const u = g.userData.pop - 1; g.scale.setScalar(Math.max(0.01, 1 + 2.7 * u * u * u + 1.7 * u * u)); } }
    if (ghostModel && ghostModel.tick) ghostModel.tick(tt, dt);
    if (selected !== null && ring.visible) { const s = ring.scale.x; ring.material.opacity = 0.65 + Math.sin(tt * 5) * 0.25; }
    crowd.update(tt, dt); updateFW(tt, dt);
    if (mode === 'walk' && route) walkCam(dt); else buildCam(dt);
    const sz = (2 * EXT) / moon.shadow.mapSize.x, tx = snap(camera.position.x, sz), tz = snap(camera.position.z, sz), ty0 = site.terrain.heightAt(tx, tz);
    const fx = mode === 'walk' ? tx : snap(cur.x, sz), fz = mode === 'walk' ? tz : snap(cur.z, sz); moon.target.position.set(fx, ty0, fz); moon.position.set(fx + MD.x * 200, ty0 + MD.y * 200, fz + MD.z * 200); moon.target.updateMatrixWorld();
    if (quality === 'low') renderer.render(scene, camera); else comp.render(dt);
  }
  requestAnimationFrame(frame);

  const api = {
    syncItems, setPath, setPaused(v) { paused = v; }, setGhost, setSelected, setQuality, get quality() { return quality; }, get fps() { return fps; }, scene, camera, renderer, crowd, site,
    setFireworks(v) { fwOn = v; }, burst: () => burst(fw[0]),
    setMode(m) { mode = m; paused = false; if (m === 'walk') { route = buildRoute(); walkT = 0; lastStop = -1; heading = null; pathRoot.visible = false; walkLook = walkPitch = 0; camera.fov = 62; camera.near = 0.3; } else { pathRoot.visible = true; camera.fov = 40; camera.near = 1.5; } camera.updateProjectionMatrix(); },
    home() { const asp = camera.aspect; cam.x = (asp < 0.8 ? -45 : -20) * SCALE; cam.z = (asp < 0.8 ? -5 : -10) * SCALE; cam.dist = (asp < 0.8 ? 300 : asp < 1.3 ? 420 : 470) * SCALE; cam.yaw = 0; },
    focus(x, z, dist) { cam.x = clamp(x, minX, maxX); cam.z = clamp(z, minZ, maxZ); if (dist) cam.dist = dist; },
    zoom(f) { cam.dist = clamp(cam.dist * f, 22, 560); }, turn(a) { cam.yaw += a; },
    get camTarget() { return { x: cur.x, z: cur.z, dist: cur.dist }; },
    capture() { return new Promise((resolve) => { if (quality === 'low') renderer.render(scene, camera); else comp.render(0.016); canvas.toBlob((b) => resolve(b), 'image/png'); }); },
    dispose() { running = false; renderer.dispose(); },
  };
  setQuality(coarse ? 'med' : 'high'); api.home(); Object.assign(cur, { x: cam.x, z: cam.z, dist: cam.dist });
  return api;
}
