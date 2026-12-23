// Dangers you act in: veld fire, locusts, lions and floods. Each one gives a warning, then happens on the map.
// The player calls people off their work and taps where they should go. Positions are part of the saved state.
import { MONTH, BLD, CROP, FOODS } from './data.js';
import { N, X0, CS, CAMP, GROUND, RIVER_HALF, riverX, cellAt, cellCentre } from './map.js';
import { mark } from './chronicle.js';
import { famOf, fullName, hasSkill } from './folk.js';

export const CRISIS = {
  fire: { em: '🔥', name: 'Veld fire', warn: 34, soon: 'Smoke on the hills. The wind is blowing it this way.', now: 'Fire! Beat it out before it reaches the buildings.', tap: 'Tap the map to choose where people cut a firebreak or fight the flames.' },
  locusts: { em: '🦗', name: 'Locusts', warn: 20, soon: 'A brown cloud is growing in the north.', now: 'Locusts are eating the crops. Drive them off.', tap: 'Tap a field to defend it.' },
  lions: { em: '🦁', name: 'Lions', warn: 24, soon: 'Fresh lion tracks near the kraals.', now: 'Lions are at the kraal. Send at least three people together.', tap: 'Tap the map to choose where people stand guard.' },
  flood: { em: '🌊', name: 'Flood', warn: 30, soon: 'Heavy rain in the hills. The river is rising.', now: 'The river is over its banks. Keep the walls up.', tap: 'Tap a building to bank up earth around it.' },
};
const TOUGH = { stonehouse: 0.2, church: 0.25, townhall: 0.2, clayhouse: 0.5, school: 0.5, quarry: 0.4, claypit: 0.4, coalpit: 0.4, well: 0, market: 0.3, smithy: 0.4, watermill: 0.4 };   // how easily it burns
const HOME = [X0 + (CAMP.ix + 2) * CS, X0 + (CAMP.iz + 2) * CS];
const key = (i, j) => j * N + i, XZ = (k) => cellCentre(k % N, Math.floor(k / N));
const hyp = (a, b, x, z) => Math.hypot(a - x, b - z);
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function createCrisis(s, h) {
  const { firebreak, rng, say, nav, occ, folk, centreOf, dims, cellsOf, remove, has, add } = h;
  const go = (x, z) => ({ k: 'go', x, z }), work = (t, act, x, z) => ({ k: 'work', t, act, fx: x, fz: z }), act = (op, o = {}) => ({ k: 'do', op, ...o });
  const byUid = (uid) => s.bld.find((b) => b.uid === uid), done = (b) => b.prog >= 1, pick = (a) => a[Math.floor(rng() * a.length)];
  const out = () => s.ppl.filter((p) => p.call && !p.hurt), all = () => [...out(), ...s.help];
  const near = (x, z) => nav().nearestFree(x, z) || HOME, spread = (r) => (rng() - 0.5) * 2 * r;
  const credit = (p, uid) => { if (p.look) return; p.deed = (p.deed || 0) + 1; if (uid) p.saw = uid; };
  const skill = (p) => famOf(s, p.fam)?.skill;
  const riverGap = (b) => Math.min(...cellsOf(b.type, b.ix, b.iz, b.rot).map((k) => { const [x, z] = XZ(k); return Math.abs(x - riverX(z)); })) - RIVER_HALF;
  const crops = () => s.bld.filter((b) => BLD[b.type].kind === 'field' && done(b) && ((b.stage === 'grow' && !b.rest && b.p > 0.05 && (b.dmg || 0) < 0.7) || (b.stage === 'ripe' && b.left > 4)));
  const kraals = () => s.bld.filter((b) => BLD[b.type].kind === 'herd' && b.type !== 'coop' && done(b) && b.n >= 3);
  const wet = () => s.bld.filter((b) => b.type !== 'camp' && done(b) && riverGap(b) < 9);

  /* ----- people ----- */
  const canCome = (p) => !p.call && !p.hurt;
  const willing = (p) => (famOf(s, p.fam)?.hap ?? 60) >= 20;
  function call(n) { // n more people, nearest to the danger first. Unhappy families stay at home.
    const c = s.crisis; if (!c) return 0; const [x, z] = c.rally || spot(), best = { fire: 'build', lions: 'hunt', flood: 'build', locusts: 'farm' }[c.k];
    const l = s.ppl.filter((p) => canCome(p) && willing(p)).sort((a, b) => hyp(a.x, a.z, x, z) - (skill(a) === best ? 14 : 0) - (famOf(s, a.fam)?.tmp === 'hot' ? 6 : 0) - (hyp(b.x, b.z, x, z) - (skill(b) === best ? 14 : 0) - (famOf(s, b.fam)?.tmp === 'hot' ? 6 : 0))).slice(0, n);
    for (const p of l) { for (const [r, q] of Object.entries(p.carry || {})) add(r, q); Object.assign(p, { call: 1, carry: null, hold: 0, site: null, q: [] }); }
    c.most = Math.max(c.most || 0, out().length); return l.length;
  }
  function release(n = 999) { for (const p of out().slice(0, n)) { delete p.call; p.q = []; } }
  const refusing = () => s.ppl.filter((p) => !p.hurt && !p.call && !willing(p)).length;
  function hurt(p, how) {
    if (p.look || p.hurt) return; delete p.call; p.q = []; p.carry = null; p.hurt = s.t + 45; say(s, `${fullName(s, p)} ${how}`, 'bad'); s.crisis.hurt = (s.crisis.hurt || 0) + 1; p.how = s.crisis.k;
  }
  function heal() { for (const p of s.ppl.slice()) if (p.hurt && s.t >= p.hurt) { delete p.hurt; p.q = []; const risk = (0.3 - (has('remedy') ? 0.1 : 0) - (hasSkill(s, 'heal') ? 0.12 : 0)) * (s.health < 40 ? 1.6 : 1); if (rng() < risk) folk.die(p, `died of the wounds from the ${{ fire: 'fire', lions: 'lion', flood: 'flood', locusts: 'work' }[p.how] || 'accident'}.`); else say(s, `${fullName(s, p)} is back on their feet.`, 'good'); } }
  function rally(x, z) { const c = s.crisis; if (!c) return; c.rally = [x, z]; for (const p of all()) if (p.q[0]?.k !== 'do') p.q = []; }
  function spot() { // where the danger is, for the camera and for people without orders
    const c = s.crisis; if (!c) return HOME;
    if (c.k === 'fire') { const l = Object.keys(c.cells); if (!l.length) return c.st === 'warn' ? c.from : c.brk; let b = l[0], bd = 1e9; for (const k of l) { const [x, z] = XZ(+k), d = hyp(x, z, ...HOME); if (d < bd) { bd = d; b = k; } } return XZ(+b); }
    if (c.k === 'locusts') return c.st === 'on' ? [c.x, c.z] : centreOf(byUid(c.to) || s.bld[0]);
    if (c.k === 'lions') { const l = c.lions.find((q) => q.st !== 'flee'); return l && c.st === 'on' ? [l.x, l.z] : centreOf(byUid(c.to) || s.bld[0]); }
    const w = weakest(); return centreOf(w || s.bld[0]);
  }

  /* ----- starting ----- */
  const strength = () => 0.62 + 0.12 * s.age + Math.min(0.4, s.t / MONTH / 110);
  function options(m) { return [['fire', (m >= 9 || m === 0) && s.scarAt !== Math.floor(s.t / MONTH / 12) ? 3 : 0], ['locusts', m >= 2 && m <= 7 && crops().length ? 1 : 0], ['lions', kraals().length && !(s.away && m >= 9) ? 1.4 : 0], ['flood', m >= 2 && m <= 6 && wet().length > 1 ? 1.4 : 0]].filter((o) => o[1]).map(([k, w]) => [k, k === s.lastCrisis ? w * 0.2 : w]); }
  function start(k) {
    s.lastCrisis = k; const pow = strength(), c = s.crisis = { k, st: 'warn', left: CRISIS[k].warn, t: 0, pow, lost: [] };
    if (k === 'fire') {
      let a; for (let q = 0; q < 12; q++) { a = pick([Math.PI, Math.PI * 0.82, -Math.PI * 0.75, Math.PI * 0.62]) + spread(0.15); if (GROUND[key(...cellAt(HOME[0] + Math.cos(a) * 44, HOME[1] + Math.sin(a) * 44))] === 0) break; }
      c.wind = [-Math.cos(a), -Math.sin(a)]; c.from = [HOME[0] + Math.cos(a) * 44, HOME[1] + Math.sin(a) * 44]; c.brk = [HOME[0] + Math.cos(a) * 25, HOME[1] + Math.sin(a) * 25]; c.cells = {}; c.gone = []; c.cut = []; c.tick = 0; c.char = {}; s.scarAt = Math.floor(s.t / MONTH / 12); burnt = new Set();
    } else if (k === 'locusts') { const b = pick(crops()); Object.assign(c, { x: centreOf(b)[0] + spread(20), z: -78, str: 85 * pow, to: b.uid, ate: 0 }); }
    else if (k === 'lions') { const b = pick(kraals()); c.to = b.uid; c.took = 0; c.lions = Array.from({ length: Math.min(5, Math.round(1.6 + pow)) }, (_, i) => ({ id: i, x: -46 + spread(5), z: (rng() < 0.5 ? -34 : 40) + spread(4), hp: 3, h: 0, st: 'in', eat: 5 + i * 3 })); for (const l of c.lions) l.z = c.lions[0].z + l.id * 2.5; }
    else { c.level = 0; c.wall = {}; c.dam = {}; }
    say(s, CRISIS[k].soon, 'bad');
  }

  /* ----- fire ----- */
  let burnt = new Set([...(s.crisis?.gone || []), ...(s.crisis?.cut || [])]);
  const grassy = (k) => GROUND[k] === 0 && !burnt.has(k) && !firebreak.has(k);
  function catches(k) { // 0 to 1: how readily this square burns
    if (!grassy(k)) return 0; const b = byUid(occ().get(k)); if (!b) return s.rain > 0 ? 0.6 : 1;
    if (BLD[b.type].kind === 'field') return b.stage === 'fallow' || b.prog < 1 ? 0 : 0.7; return TOUGH[b.type] ?? 0.9;
  }
  const guarded = (k) => has('breaks') && !occ().has(k) && D8.some(([a, b]) => occ().has(k + a * 2 + b * 2 * N));
  function light(k) { s.crisis.cells[k] = occ().has(k) ? 17 : 7; }
  function ash(k) { // a square has burned right through
    const c = s.crisis; delete c.cells[k]; burnt.add(k); c.gone.push(k); const b = byUid(occ().get(k)); if (!b) return;
    const size = cellsOf(b.type, b.ix, b.iz, b.rot).length;
    if (BLD[b.type].kind === 'field') { if (b.stage === 'ripe') b.left *= 1 - 0.9 / size; else b.dmg = Math.min(0.9, (b.dmg || 0) + 1 / size); c.crop = 1; return; }
    c.char[b.uid] = (c.char[b.uid] || 0) + 1 / size;
    if (BLD[b.type].store && !(c.char[b.uid] % 0.25 > 1 / size)) { for (const r of ['timber', 'reeds', 'fodder', ...FOODS]) s.res[r] *= 0.88; c.goods = 1; }
    if (c.char[b.uid] >= 0.6) { if (b.type === 'camp') { c.char[b.uid] = -9; if (s.wagons) { s.wagons--; c.lost.push('camp wagon'); say(s, 'One of the camp wagons has burned.', 'bad'); } } else wreck(b, 'burned down'); }
  }
  function wreck(b, how) { const c = s.crisis, name = BLD[b.type].name.toLowerCase(); c.lost.push(name); say(s, `The ${name} has ${how}.`, 'bad'); remove(b.uid, true); }
  function fire(dt) {
    const c = s.crisis; if (c.st === 'on' && !c.lit) { c.lit = 1; const [x, z] = c.from, n = Math.round(1 + 2.2 * c.pow); for (let q = -n; q <= n; q++) { const k = key(...cellAt(x - c.wind[1] * q * 1.6, z + c.wind[0] * q * 1.6)); if (grassy(k)) light(k); } }
    if (c.st !== 'on') return; const hush = c.t < 80 ? 1 : Math.max(0, 1 - (c.t - 80) / 15);
    for (const k of Object.keys(c.cells)) if ((c.cells[k] -= dt) <= 0) ash(+k);
    if ((c.tick += dt) >= 0.5) { c.tick -= 0.5; const fast = 0.165 * Math.min(1.35, c.pow) * hush; for (const ks of Object.keys(c.cells)) { const k = +ks; for (const [a, b] of D8) { const i = (k % N) + a, j = Math.floor(k / N) + b; if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue; const q = key(i, j); if (c.cells[q]) continue; let f = catches(q); const dot = (a * c.wind[0] + b * c.wind[1]) / Math.hypot(a, b); if (!f && firebreak.has(q) && !has('breaks') && dot > 0.6 && rng() < 0.0012 * hush) { const far = key(Math.max(1, Math.min(N - 2, i + a)), Math.max(1, Math.min(N - 2, j + b))); if (catches(far) && !c.cells[far]) { light(far); if (!c.leapt) { c.leapt = 1; say(s, 'Sparks have jumped the firebreak!', 'bad'); } } continue; } if (!f) continue; const p = fast * (0.1 + Math.pow(Math.max(0, dot), 3)) * f * (guarded(q) ? 0.12 : 1); if (rng() < p) light(q); } } }
    if (!Object.keys(c.cells).length) finish();
  }
  function planFire(p) {
    const c = s.crisis, l = Object.keys(c.cells); const r = c.rally;
    let best = null, bd = 1e9; for (const ks of l) { const [x, z] = XZ(+ks), d = hyp(x, z, p.x, p.z) + (r ? 1.2 * hyp(x, z, ...r) : 0.55 * hyp(x, z, ...HOME)) + ((+ks * 7 + p.id * 13) % 11) * 0.5; if (d < bd) { bd = d; best = [x, z]; } }
    if (best && (!r || hyp(...best, ...r) < 22)) { const L = Math.max(0.1, hyp(p.x, p.z, ...best)), e = near(best[0] + ((p.x - best[0]) / L) * 1.6, best[1] + ((p.z - best[1]) / L) * 1.6); p.q = [go(...e), work(1.5, 'beat', ...best), act('beat')]; return true; }
    // nothing to beat yet: cut a firebreak across the wind
    const [bx, bz] = r || c.brk; let cell = null, cd = 1e9; for (let q = -9; q <= 9; q++) for (const w of [0, 1]) { const k = key(...cellAt(bx - c.wind[1] * q * CS + c.wind[0] * w * CS, bz + c.wind[0] * q * CS + c.wind[1] * w * CS)); if (!grassy(k) || occ().has(k) || c.cells[k]) continue; const d = Math.abs(q) + w * 0.4 + ((k + p.id * 5) % 7) * 0.45; if (d < cd) { cd = d; cell = k; } }
    if (cell === null) { p.q = [go(...near(bx + spread(4), bz + spread(4))), work(1.5, 'idle', ...c.from)]; return true; }
    const [x, z] = XZ(cell); p.q = [go(...near(x, z)), work(2, 'dig', x, z + 1), act('cut', { cell })]; return true;
  }

  /* ----- locusts ----- */
  function locusts(dt) {
    const c = s.crisis; if (c.st !== 'on') return; let b = byUid(c.to); if (!b || !crops().includes(b)) { const l = crops().sort((p, q) => hyp(...centreOf(p), c.x, c.z) - hyp(...centreOf(q), c.x, c.z)); b = l[0]; c.to = b?.uid; }
    if (!b || c.str <= 0 || c.t > 85) { finish(); return; }
    const [x, z] = centreOf(b), L = hyp(x, z, c.x, c.z), v = 6 * dt; if (L > 1.5) { c.x += ((x - c.x) / L) * Math.min(L, v); c.z += ((z - c.z) / L) * Math.min(L, v); return; }
    const eat = dt * 0.0004 * c.str; if (b.stage === 'ripe') { const n = Math.min(b.left, eat * CROP[BLD[b.type].crop].yield); b.left -= n; } else b.dmg = Math.min(0.9, (b.dmg || 0) + eat); c.ate += eat;
  }
  function planLocusts(p) { const c = s.crisis, r = c.rally, b = (r && crops().sort((a, q) => hyp(...centreOf(a), ...r) - hyp(...centreOf(q), ...r))[0]) || byUid(c.to) || crops()[0]; if (!b) return false; const [x, z] = centreOf(b), { w, d } = dims(b.type, b.rot), e = near(x + spread(w - 0.6), z + spread(d - 0.6)); p.q = [go(...e), work(2, 'wave', x + spread(3), z + spread(3)), act('scare')]; return true; }
  function cutGreen() { let n = 0; for (const b of crops()) if (b.stage === 'grow' && b.p >= 0.55 && b.type !== 'orchard') { const C = CROP[BLD[b.type].crop]; b.left = C.yield * b.p * 0.65 * (1 - (b.dmg || 0)); b.stage = 'ripe'; b.p = 1; n++; } return n; }

  /* ----- lions ----- */
  function lions(dt) {
    const c = s.crisis; if (c.st !== 'on') return; let b = byUid(c.to); if (!b || !(b.n >= 2)) { b = kraals()[0]; c.to = b?.uid; }
    if (!b || c.t > 85) for (const l of c.lions) l.st = 'flee';
    const [bx, bz] = b ? centreOf(b) : [0, 0], R = b ? Math.max(BLD[b.type].w, BLD[b.type].d) + 1.6 : 4;
    for (const l of c.lions) {
      const a = l.id * 2.1 + 0.7, [tx, tz] = l.st === 'flee' ? [-90, l.z < 0 ? -60 : 60] : [bx + Math.cos(a) * R, bz + Math.sin(a) * R], L = hyp(tx, tz, l.x, l.z);
      if (L > 0.4) { const v = Math.min(L, (l.st === 'flee' ? 6.5 : 3.4) * dt); l.x += ((tx - l.x) / L) * v; l.z += ((tz - l.z) / L) * v; l.h = Math.atan2(tx - l.x, tz - l.z); if (l.st === 'eat') l.st = 'in'; continue; }
      if (l.st === 'flee') { l.st = 'gone'; continue; } l.st = 'eat'; l.h = Math.atan2(bx - l.x, bz - l.z);
      if ((l.eat -= dt * (c.lit ? 0.45 : 1)) <= 0) { l.eat = 9; if (b.n >= 2) { b.n -= 1; c.took++; say(s, `A lion took one from the ${BLD[b.type].name.toLowerCase()}.`, 'bad'); } }
    }
    c.lions = c.lions.filter((l) => l.st !== 'gone' && !(l.st === 'flee' && l.x < -62)); if (!c.lions.length) finish();
  }
  function planLions(p) {
    const c = s.crisis, r = c.rally, l = c.st === 'on' && c.lions.filter((q) => q.st !== 'flee').sort((a, b) => hyp(a.x, a.z, ...(r || [p.x, p.z])) - hyp(b.x, b.z, ...(r || [p.x, p.z])))[0];
    if (l && (!r || hyp(l.x, l.z, ...r) < 24)) { const L = Math.max(0.1, hyp(p.x, p.z, l.x, l.z)); if (L < 11) { p.q = [work(2.2, 'aim', l.x, l.z), act('shoot', { id: l.id })]; return true; } const e = near(l.x + ((p.x - l.x) / L) * 8 + spread(2), l.z + ((p.z - l.z) / L) * 8 + spread(2)); p.q = [go(...e)]; return true; }
    const [x, z] = r || centreOf(byUid(c.to) || s.bld[0]), a = p.id * 2.4; p.q = [go(...near(x + Math.cos(a) * 6, z + Math.sin(a) * 6)), work(1.5, 'aim', x + Math.cos(a) * 20, z + Math.sin(a) * 20)]; return true;
  }

  /* ----- flood ----- */
  const reach = () => (2 + 7 * s.crisis.level) * Math.min(1.15, s.crisis.pow);
  function weakest() { const c = s.crisis; return wet().filter((b) => riverGap(b) < 9 * Math.min(1.15, c.pow)).sort((a, b) => (c.wall[a.uid] || 0) - (c.dam[a.uid] || 0) - ((c.wall[b.uid] || 0) - (c.dam[b.uid] || 0)))[0]; }
  function flood(dt) {
    const c = s.crisis; c.level = c.st === 'warn' ? 0.15 * (1 - c.left / CRISIS.flood.warn) : c.t < 15 ? 0.15 + 0.85 * (c.t / 15) : c.t < 58 ? 1 : Math.max(0, 1 - (c.t - 58) / 14); if (c.st !== 'on') return;
    for (const b of wet()) { if (riverGap(b) > reach()) continue; const w = c.wall[b.uid] || 0;
      if (BLD[b.type].kind === 'field') { if (b.stage !== 'fallow') { b.dmg = Math.min(0.9, (b.dmg || 0) + dt * 0.02 * (1 - w)); c.crop = 1; } continue; }
      c.dam[b.uid] = (c.dam[b.uid] || 0) + dt * 0.027 * Math.max(0, 1 - w * 1.05) * (b.type === 'watermill' ? 0.6 : 1); if (c.dam[b.uid] >= 1) wreck(b, 'been washed away'); }
    if (c.t > 72) finish();
  }
  function planFlood(p) { const c = s.crisis, r = c.rally, l = wet().filter((b) => (c.wall[b.uid] || 0) < 1), b = (r && l.filter((q) => hyp(...centreOf(q), ...r) < 14).sort((a, q) => hyp(...centreOf(a), ...r) - hyp(...centreOf(q), ...r))[0]) || l.sort((a, q) => riverGap(a) - riverGap(q) + (BLD[a.type].kind === 'field' ? 6 : 0) - (BLD[q.type].kind === 'field' ? 6 : 0))[0]; if (!b) { p.q = [work(1.5, 'idle', p.x, p.z + 1)]; return true; } const [x, z] = centreOf(b), { w, d } = dims(b.type, b.rot), a = rng() * 6.283; p.q = [go(...near(x + Math.sin(a) * (w + 1), z + Math.cos(a) * (d + 1))), work(2.4, 'dig', x, z), act('bank', { uid: b.uid })]; return true; }

  /* ----- one extra choice for each danger ----- */
  function special() {
    const c = s.crisis; if (!c) return null;
    if (c.k === 'locusts') { const n = crops().filter((b) => b.stage === 'grow' && b.p >= 0.55 && b.type !== 'orchard').length; return { t: 'Cut the crops green', d: n ? `${n} ${n > 1 ? 'fields' : 'field'} can be cut now, for about half a harvest` : 'No field is far enough along', ok: n > 0 && !c.used }; }
    if (c.k === 'lions') return { t: 'Light fires round the kraal', d: 'Costs 12 timber. The lions take half as many', ok: !c.used && s.res.timber >= 12 };
    if (c.k === 'flood') { const b = weakest(); return { t: b && BLD[b.type].kind !== 'field' ? `Take down the ${BLD[b.type].name.toLowerCase()}` : 'Take a building down', d: 'You lose it, but save all its timber and stone', ok: !!b && BLD[b.type].kind !== 'field' }; }
    const n = s.res.fodder + s.res.reeds; return { t: 'Drag the stores clear', d: 'Keeps goods safe. Takes 4 people', ok: !c.used && n + s.res.timber > 0 && c.t < 60 };
  }
  function doSpecial() {
    const c = s.crisis, o = special(); if (!o?.ok) return false; c.used = 1;
    if (c.k === 'locusts') cutGreen(); if (c.k === 'lions') { s.res.timber -= 12; c.lit = 1; }
    if (c.k === 'flood') { const b = weakest(); c.used = 0; say(s, `The ${BLD[b.type].name.toLowerCase()} was taken down before the water got it.`); remove(b.uid, false, 1); }
    if (c.k === 'fire') { c.safe = ['timber', 'reeds', 'fodder', ...FOODS].map((r) => [r, s.res[r]]); const l = s.ppl.filter(canCome).slice(0, 4); for (const p of l) p.q = [go(...near(HOME[0] + spread(5), HOME[1] + 8)), work(14, 'dig', ...HOME)]; }
    return true;
  }

  const OPS = {
    beat(p) { const c = s.crisis; if (c?.k !== 'fire') return; let n = 0, hot = 0; for (const ks of Object.keys(c.cells)) { const [x, z] = XZ(+ks), d = hyp(x, z, p.x, p.z); if (d < 5) hot++; if (d < 3.4 && n < 5) { delete c.cells[ks]; burnt.add(+ks); c.gone.push(+ks); n++; credit(p, occ().get(+ks)); } } if (hot > 7 && rng() < 0.025) hurt(p, 'was badly burned.'); },
    cut(p, q) { const c = s.crisis; if (c?.k !== 'fire' || c.cells[q.cell] || burnt.has(q.cell)) return; burnt.add(q.cell); c.cut.push(q.cell); credit(p); },
    scare(p) { const c = s.crisis; if (c?.k !== 'locusts' || c.st !== 'on') return; if (hyp(p.x, p.z, c.x, c.z) < 9) { c.str -= 1.7 * (skill(p) === 'farm' ? 1.4 : 1); credit(p, c.to); } },
    shoot(p, q) { const c = s.crisis; if (c?.k !== 'lions') return; const l = c.lions.find((o) => o.id === q.id); if (!l || l.st === 'flee' || hyp(p.x, p.z, l.x, l.z) > 13) return; const team = all().filter((o) => hyp(o.x, o.z, l.x, l.z) < 12).length; if (rng() < ({ hunt: 0.6, herd: 0.45 }[skill(p)] || 0.27)) { l.hp--; credit(p, c.to); if (l.hp <= 0) l.st = 'flee'; } else if (rng() < (team < 3 ? 0.16 : 0.012)) hurt(p, 'was mauled by a lion.'); },
    bank(p, q) { const c = s.crisis; if (c?.k !== 'flood' || !byUid(q.uid)) return; c.wall[q.uid] = Math.min(1, (c.wall[q.uid] || 0) + 0.045 * (skill(p) === 'build' ? 1.5 : 1)); credit(p, q.uid); if (c.st === 'on' && rng() < 0.002) hurt(p, 'was pulled out of the flood, half drowned.'); },
  };

  /* ----- help from the neighbours, if you have earned it ----- */
  function neighbours() {
    const g = s.good.hlubi; if (g < 60 || s.age < 1 || s.help.length) return; const n = g > 80 ? 5 : 3, [x, z] = near(-12, -40);
    for (let i = 0; i < n; i++) s.help.push({ id: 9200 + i, nm: '', f: i % 3 === 2, look: 1, x: x + spread(2), z: z + spread(2), h: 0, q: [], act: 'idle', carry: null, job: null });
    s.crisis.friends = n; say(s, `${n} Hlubi neighbours have come running to help.`, 'good');
  }

  /* ----- the end ----- */
  function finish() {
    const c = s.crisis, K = CRISIS[c.k]; if (c.safe) for (const [r, n] of c.safe) s.res[r] = Math.max(s.res[r], n);
    const hero = s.ppl.filter((p) => p.deed >= (c.k === 'lions' ? 2 : 3)).sort((a, b) => b.deed - a.deed)[0], b = hero && byUid(hero.saw), who = hero && fullName(s, hero), lost = [...new Set(c.lost)].map((n) => { const k = c.lost.filter((q) => q === n).length; return k > 1 ? `${k} ${n}${n.endsWith('s') ? '' : 's'}`.replace(/ys$/, 'ies') : n === 'camp wagon' ? 'a camp wagon' : `the ${n}`; });
    const deed = !hero ? '' : { fire: b ? `${who} beat out the flames at the ${BLD[b.type].name.toLowerCase()}.` : `${who} fought it longest.`, locusts: `${who} would not leave the field.`, lions: `${who} drove them off.`, flood: b ? `${who} kept the water out of the ${BLD[b.type].name.toLowerCase()}.` : `${who} worked on the walls to the end.` }[c.k];
    const harm = lost.length ? `We lost ${lost.length > 1 ? lost.slice(0, -1).join(', ') + ' and ' + lost.at(-1) : lost[0]}.` : c.k === 'lions' ? (c.took ? `They took ${c.took} ${c.took > 1 ? 'animals' : 'animal'}.` : 'They took nothing.') : c.k === 'locusts' ? (c.ate > 1.2 ? 'Most of the crop was gone.' : c.ate > 0.35 ? 'Part of the crop was gone.' : 'The crop was saved.') : c.crop ? 'Some of the crop was gone.' : 'No building was lost.';
    const text = `${{ fire: 'A veld fire came over the hills.', locusts: 'Locusts came out of the north.', lions: 'Lions came to the kraals.', flood: 'The river burst its banks.' }[c.k]} ${harm}${deed ? ' ' + deed : ''}${c.friends ? ' Our Hlubi neighbours came to help.' : ''}`;
    if (c.k === 'fire' && firebreak.share() > 0.6 && !c.lost.length) c.held = 1;
    mark(s, K.em, text + (c.held ? ' The firebreak did its work.' : ''), hero && !lost.length ? `The year ${who} ${{ fire: 'stopped the fire', locusts: 'saved the harvest', lions: 'faced the lions', flood: 'held back the river' }[c.k]}` : `The year of the ${{ fire: 'fire', locusts: 'locusts', lions: 'lions', flood: 'flood' }[c.k]}`, 3 + lost.length);
    if (hero) folk.hap(hero.fam, 9); if (!c.most) for (const f of s.fam) folk.hap(f.id, lost.length ? -10 : -3); else if (c.most) for (const f of s.fam) folk.hap(f.id, 3);
    if (c.k === 'fire') s.scar = [...c.gone, ...c.cut]; if (c.friends) s.good.hlubi = Math.min(100, s.good.hlubi + 3);
    say(s, `${K.name} over. ${harm}${deed ? ' ' + deed : ''}`, lost.length ? 'bad' : 'good'); s.done = { k: c.k, text, bad: lost.length > 0, id: s.uid++ };
    for (const p of [...s.ppl, ...s.help]) { delete p.call; delete p.deed; delete p.saw; if (p.act !== 'walk' || p.look) p.q = []; } s.crisis = null;
    s.nextCrisis = Math.floor(s.t / MONTH) + 3 + Math.floor(rng() * 3);
  }

  return {
    ops: OPS, call, release, rally, special, doSpecial, spot, start, refusing, options,
    called: () => out().length,
    // What a called person does next. Returns false when there is nothing for them.
    plan(p) { const c = s.crisis; if (!c) return false; return { fire: planFire, locusts: planLocusts, lions: planLions, flood: planFlood }[c.k](p); },
    planHelp(p) { if (this.plan(p)) return; const e = near(-12, -40); if (hyp(p.x, p.z, ...e) < 3) { s.help = s.help.filter((o) => o !== p); return; } p.q = [go(...e)]; },
    month(n, m) { if (s.scar.length && m >= 1 && m <= 6) s.scar = s.scar.filter(() => rng() < 0.45); if (s.crisis || s.ask || n < s.nextCrisis) return; const o = options(m); if (!o.length) return; let r = rng() * o.reduce((a, b) => a + b[1], 0); for (const [k, w] of o) { r -= w; if (r <= 0) { start(k); return; } } },
    step(dt) { heal(); const c = s.crisis; if (!c) return; if (c.st === 'warn') { if ((c.left -= dt) <= 0) { c.st = 'on'; c.t = 0; say(s, CRISIS[c.k].now, 'bad'); neighbours(); if (!out().length) { const n = call(Math.max(3, Math.ceil(s.ppl.length * 0.2))); c.most = 0; c.self = n; } } } else c.t += dt; ({ fire, locusts, lions, flood })[c.k](dt); },
  };
}
