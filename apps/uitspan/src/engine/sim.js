// The settlement itself: people, buildings, seasons and trade. Plain JavaScript, no DOM, no three.js.
// The whole state is JSON, so saving is JSON.stringify(state).
import { NEXT_HOME, MONTH, MONTHS, SEASONS, START_YEAR, RES, FOODS, AGES, BLD, CROP, TECH, PARTNERS, LOT, NAMES_M, NAMES_F } from './data.js';
import { N, CS, X0, CAMP, GROUND, NODES, nodePos, cellCentre, cellAt, riverX, mulberry32 } from './map.js';
import { createNav } from './nav.js';
import { createRoad, awayOf } from './road.js';
import { createFolk, newFamily, knack, famOf, membersOf, the, MAX_FAM, STORY } from './folk.js';
import { createCrisis } from './crisis.js';
import { createFirebreak, BREAK_JOB, BREAK_SLOTS, breakers } from './firebreak.js';
import { mark } from './chronicle.js';

export const REACH = 40;   // how far gatherers go from their building, in metres
export const MAX_PEOPLE = 96;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- reading the state ---------- */
export const monthNo = (s) => Math.floor(s.t / MONTH);
export const monthOf = (s) => monthNo(s) % 12;
export const seasonOf = (s) => Math.floor(monthOf(s) / 3);
export const isWinter = (s) => seasonOf(s) === 3;
export function dateOf(s) { const n = monthNo(s); return { month: MONTHS[n % 12], season: SEASONS[Math.floor((n % 12) / 3)], year: START_YEAR + Math.floor((n + 8) / 12), into: (s.t % MONTH) / MONTH }; }
export const has = (s, tech) => !!s.tech[tech];
export const built = (s, type) => s.bld.filter((b) => b.type === type && b.prog >= 1).length;
export const dims = (type, rot) => (rot % 2 ? { w: BLD[type].d, d: BLD[type].w } : { w: BLD[type].w, d: BLD[type].d });
export function centreOf(b) { const { w, d } = dims(b.type, b.rot); return [X0 + (b.ix + w / 2) * CS, X0 + (b.iz + d / 2) * CS]; }
export const capOf = (s) => 120 * (s.bld.reduce((n, b) => n + (BLD[b.type].store && b.prog >= 1 ? 1 : 0), 0));
export const foodOf = (s) => FOODS.reduce((n, f) => n + s.res[f], 0);
// The home people can sleep in here now. While a home is being upgraded they stay in the old one.
export const homeOf = (b) => { const t = b.prog >= 1 ? b.type : b.was && b.was.type; return t && BLD[t].beds ? BLD[t] : null; };
export const bedsOf = (s) => s.wagons * 4 + s.bld.reduce((n, b) => n + (homeOf(b)?.beds || 0), 0);
// You pay only for what the new home needs beyond the old one.
export const upgradeCost = (type) => { const o = {}, old = BLD[type].cost; for (const [r, n] of Object.entries(BLD[NEXT_HOME[type]].cost)) if (n > (old[r] || 0)) o[r] = n - (old[r] || 0); return o; };
export const workersOf = (s, uid) => s.ppl.filter((p) => p.job === uid).length;
export const popOf = (s) => s.ppl.length + awayOf(s);   // people on the road still belong here
export const isFree = (p) => p.job === null && !p.hurt && !p.call;
export const freeHands = (s) => s.ppl.filter(isFree).length;
export const canAfford = (s, cost) => Object.entries(cost).every(([r, n]) => (r === 'rds' ? s.rds : s.res[r]) >= n);
const pay = (s, cost, k = -1) => { for (const [r, n] of Object.entries(cost)) if (r === 'rds') s.rds += n * k; else s.res[r] = Math.max(0, s.res[r] + n * k); };
const add = (s, r, n) => { s.res[r] = Math.min(Math.max(capOf(s), s.res[r]), s.res[r] + n); };
const full = (s, r) => s.res[r] >= capOf(s) - 0.5;
export const toolFactor = (s) => 0.5 + 0.5 * clamp(s.res.tools / Math.max(1, s.ppl.length * 0.7), 0, 1);
export const workRate = (s) => toolFactor(s) * (0.85 + 0.35 * s.quality / 100) * (0.6 + 0.4 * s.health / 100);

export function watered(s, b) {
  const [x, z] = centreOf(b);
  if (Math.abs(x - riverX(z)) < 24) return true;
  return s.bld.some((o) => { if (o.type !== 'well' || o.prog < 1) return false; const [a, c] = centreOf(o); return Math.hypot(a - x, c - z) < 24; });
}

// Quality of life, in five parts of 20.
export function qualityParts(s) {
  const pop = Math.max(1, s.ppl.length), kinds = FOODS.filter((f) => s.res[f] > pop * 0.15).length;
  let left = pop, homes = 0;
  const beds = s.bld.filter(homeOf).map((b) => ({ n: homeOf(b).beds, q: homeOf(b).comfort - (watered(s, b) ? 0 : 0.2) })).sort((a, b) => b.q - a.q);
  for (const b of beds) { const n = Math.min(left, b.n); homes += n * b.q; left -= n; }
  homes = (homes + Math.min(left, s.wagons * 4) * 0.12) / pop;
  const cover = (type) => Math.min(1, (built(s, type) * 70) / pop);
  return {
    food: Math.min(1, kinds / 5) * (s.hungry ? 0.3 : 1), homes, clothes: s.clothed,
    faith: Math.min(1, (has(s, 'bible') ? 0.25 : 0) + 0.45 * cover('church') + 0.3 * cover('school')),
    leisure: Math.min(1, 0.15 + (has(s, 'nagmaal') ? 0.2 : 0) + 0.25 * cover('market') + 0.4 * s.merry),
  };
}
const qualityOf = (s) => Object.values(qualityParts(s)).reduce((a, b) => a + b, 0) * 20;

const NEED_TEXT = {
  food: (n) => `${n} food in store`, pop: (n) => `${n} people`, winters: () => 'Survive a winter', beasts: (n) => `${n} animals in your kraals`, trades: (n) => `Trade ${n} times`, quality: (n) => `Quality of life at ${n}`, tech: (id) => `Learn: ${TECH[id].name}`,
};
export function needsOf(s) {
  return Object.entries(AGES[s.age].needs).map(([k, n]) => {
    const have = k === 'food' ? foodOf(s) : k === 'pop' ? popOf(s) : k === 'winters' ? s.winters : k === 'trades' ? s.trades : k === 'quality' ? s.quality
      : k === 'beasts' ? s.bld.reduce((a, b) => a + (BLD[b.type].kind === 'herd' && b.type !== 'coop' ? Math.floor(b.n || 0) : 0), 0) : k === 'tech' ? (has(s, n) ? 1 : 0) : built(s, k);
    const want = k === 'tech' ? 1 : n;
    return { k, text: NEED_TEXT[k] ? NEED_TEXT[k](n) : `${n} × ${BLD[k].name}`, have: Math.floor(have), want, ok: have >= want };
  });
}

/* ---------- a new trek ---------- */
export function newGame(seed = 1) {
  const res = Object.fromEntries(Object.keys(RES).map((r) => [r, 0]));
  Object.assign(res, { meat: 44, maize: 58, veg: 12, timber: 54, reeds: 12, tools: 12, iron: 5, hides: 3 });
  const s = { v: 1, seed, t: 0, age: 0, res, rds: 20, wagons: 3, health: 90, quality: 20, clothed: 0.35, merry: 0, hungry: false, cold: false,
    bld: [{ uid: 1, type: 'camp', ix: CAMP.ix, iz: CAMP.iz, rot: 0, prog: 1 }], ppl: [], nodes: NODES.map((n) => n.amt), grow: {}, uid: 2, pid: 1,
    tech: {}, study: null, good: { hlubi: 40, zulu: 35 }, trades: 0, winters: 0, drought: 0, rain: 0, away: false, vis: [], treks: [], log: [], ask: null, over: null, won: false, lastEvent: 2, week: 0, rs: seed * 7919 + 13, ...EXTRA() };
  for (let i = 0, f; i < 12; i++) { if (i % 4 === 0) f = newFamily(s, () => rng(s), true); addPerson(s, i % 2 === 1, undefined, f.id); }
  say(s, 'Three wagons stop beside the river. This looks like a good place.', 'good');
  mark(s, '⛺', `Three wagons stopped beside the river: ${s.fam.slice(0, 2).map(the).join(', ')} and ${the(s.fam[2])}.`, 'The year of the wagons', 1.5);
  return s;
}
// Everything the families, the dangers and the chronicle remember.
const EXTRA = () => ({ fam: [], fid: 1, feud: null, wed: [], later: [], book: [], crisis: null, help: [], scar: [], done: null, nextCrisis: 3, nextStory: 1 });
function rng(s) { const v = mulberry32(s.rs)(); s.rs = (s.rs + 0x6d2b79f5) | 0; return v; }
const pick = (s, a) => a[Math.floor(rng(s) * a.length)];
export function say(s, text, tone = '') { s.log.unshift({ id: s.uid++, t: s.t, text, tone }); s.log.length = Math.min(s.log.length, 40); }
function addPerson(s, f = rng(s) < 0.5, at, fam = null) {
  const a = rng(s) * 6.283, r = 3 + rng(s) * 6, [cx, cz] = at || campAt();
  s.ppl.push({ id: s.pid++, nm: pick(s, f ? NAMES_F : NAMES_M), f, x: cx + Math.cos(a) * r, z: cz + 6 + Math.sin(a) * r * 0.5, h: a, job: null, q: [], act: 'idle', carry: null, fam });
}
const campAt = () => [X0 + (CAMP.ix + 2) * CS, X0 + (CAMP.iz + 2) * CS];

/* ---------- the engine: wraps a state with route-finding ---------- */
export function createSim(state) {
  const s = state;
  s.vis ||= []; s.treks ||= []; for (const r of Object.keys(RES)) s.res[r] ??= 0;   // saves from before traders could be seen
  if (!s.fam) { // saves from before families: put people into families of four
    Object.assign(s, EXTRA(), { nextCrisis: monthNo(s) + 2, nextStory: monthNo(s) + 1 });
    const all = [...s.ppl, ...s.treks.flatMap((t) => t.crew)], size = Math.max(4, Math.ceil(all.length / MAX_FAM)); let f; all.forEach((p, i) => { if (i % size === 0) f = newFamily(s, () => rng(s)); p.fam = f.id; });
    mark(s, '📜', 'The first pages of this story were never written down.');
  }
  let nav, occ;
  const road = createRoad(s, { nav: () => nav, occ: () => occ, rng, say, built });
  const folk = createFolk(s, { rng: () => rng(s), say, add: (r, n) => add(s, r, n), unlocked: (t) => unlocked(t), spare: () => bedsOf(s) - popOf(s), settlers: (n) => settlers(n, true) });
  const firebreak = createFirebreak(s, { rng: () => rng(s), nav: () => nav, has: (t) => has(s, t), cellsOf, wear: () => wear() });
  const danger = createCrisis(s, { firebreak, rng: () => rng(s), say, nav: () => nav, occ: () => occ, folk, centreOf, dims, cellsOf, has: (t) => has(s, t), add: (r, n) => add(s, r, n), remove: (...a) => remove(...a) });

  function rebuild() {
    occ = new Map(); const walk = new Uint8Array(N * N);
    for (const b of s.bld) for (const k of cellsOf(b.type, b.ix, b.iz, b.rot)) occ.set(k, b.uid);
    const solid = new Set(); for (const b of s.bld) if (!BLD[b.type].walk) for (const k of cellsOf(b.type, b.ix, b.iz, b.rot)) solid.add(k);
    for (let k = 0; k < N * N; k++) walk[k] = (GROUND[k] === 0 || GROUND[k] === 3) && !solid.has(k) ? 1 : 0;
    nav = createNav({ walk, nx: N, nz: N, x0: X0, z0: X0, cs: CS });
    for (const p of [...s.ppl, ...s.help]) { if (!nav.free(p.x, p.z)) { const q = nav.nearestFree(p.x, p.z); if (q) [p.x, p.z] = q; } for (const st of p.q) delete st.path; }
    road.rerouted(); firebreak.changed();
  }

  /* ----- placing ----- */
  function whyNot(type, ix, iz, rot, self) {   // self: a building that is making way for this one
    const { w, d } = dims(type, rot), B = BLD[type]; let wet = false;
    if (ix < 1 || iz < 1 || ix + w > N - 1 || iz + d > N - 1) return 'Outside the valley';
    for (let j = iz; j < iz + d; j++) for (let i = ix; i < ix + w; i++) {
      const k = j * N + i;
      if (GROUND[k] === 1 || GROUND[k] === 3) return 'That is in the river';
      if (GROUND[k] === 2) return 'Too steep here';
      if (occ.has(k) && occ.get(k) !== self) return 'Something is already here';
    }
    for (const n of NODES) if (['stone', 'clay', 'coal'].includes(n.type) && s.nodes[n.id] > 0) { const [i, j] = cellAt(n.x, n.z); if (i >= ix && i < ix + w && j >= iz && j < iz + d) return `${n.type === 'stone' ? 'Rocks are' : 'A deposit is'} in the way`; }
    if (B.water) { for (let j = iz - 1; j <= iz + d; j++) for (let i = ix - 1; i <= ix + w; i++) if (GROUND[j * N + i] === 1) wet = true; if (!wet) return 'Must stand beside the river'; }
    if (B.node) { const c = centreOf({ type, ix, iz, rot }); if (!NODES.some((n) => n.type === B.node && s.nodes[n.id] >= 1 && dist(n, c) < REACH)) return `Too far from ${B.node === 'game' ? 'any herd' : B.node === 'tree' ? 'trees' : B.node}`; }
    return '';
  }
  const dist = (n, c) => { const [x, z] = nodePos(n, s.t); return Math.hypot(x - c[0], z - c[1]); };
  const unlocked = (type) => BLD[type].age <= s.age && (!BLD[type].tech || has(s, BLD[type].tech));

  function place(type, ix, iz, rot = 0) {
    if (!unlocked(type) || !canAfford(s, BLD[type].cost)) return 'Not enough goods';
    const why = whyNot(type, ix, iz, rot); if (why) return why;
    pay(s, BLD[type].cost); clearTrees(type, ix, iz, rot);
    s.bld.push({ uid: s.uid++, type, ix, iz, rot, prog: 0 }); rebuild();
    for (const p of s.ppl) if (p.job === null && p.act !== 'build' && !p.carry) p.q = [];
    return '';
  }
  // Rebuild a home as the next kind, growing to whichever side has room.
  function upgradeSpot(b) {
    const type = NEXT_HOME[b.type], a = dims(b.type, b.rot); let best = null;
    for (const rot of [b.rot, (b.rot + 1) % 4]) { const n = dims(type, rot); if (best) break; for (let iz = b.iz + a.d - n.d; iz <= b.iz; iz++) for (let ix = b.ix + a.w - n.w; ix <= b.ix; ix++) { if (whyNot(type, ix, iz, rot, b.uid)) continue; let tight = 0; for (let j = iz - 1; j <= iz + n.d; j++) for (let i = ix - 1; i <= ix + n.w; i++) { const u = occ.get(j * N + i); if (u !== undefined && u !== b.uid) tight++; } if (!best || tight < best.tight) best = { ix, iz, rot, tight }; } }
    return best;
  }
  function whyNotUpgrade(uid) {
    const b = byUid(uid), type = b && NEXT_HOME[b.type]; if (!type) return 'This cannot be upgraded'; if (b.prog < 1) return 'Still being built';
    if (BLD[type].age > s.age) return `Needs ${AGES[BLD[type].age].name}`; if (!unlocked(type)) return `First learn ${TECH[BLD[type].tech].name}`;
    if (!upgradeSpot(b)) return 'No room to grow. It needs one more open row beside it'; if (!canAfford(s, upgradeCost(b.type))) return 'Not enough goods'; return '';
  }
  function upgrade(uid) {
    const why = whyNotUpgrade(uid); if (why) return why; const b = byUid(uid), p = upgradeSpot(b), paid = upgradeCost(b.type), type = NEXT_HOME[b.type];
    pay(s, paid); clearTrees(type, p.ix, p.iz, p.rot); b.was = { type: b.type, ix: b.ix, iz: b.iz, rot: b.rot, paid }; Object.assign(b, { type, ix: p.ix, iz: p.iz, rot: p.rot, prog: 0 }); rebuild();
    for (const q of s.ppl) if (q.job === null && q.act !== 'build' && !q.carry && !q.call) q.q = []; return '';
  }
  function clearTrees(type, ix, iz, rot) {
    const { w, d } = dims(type, rot);
    for (const n of NODES) if ((n.type === 'tree' || n.type === 'reeds') && s.nodes[n.id] > 0) { const [i, j] = cellAt(n.x, n.z); if (i >= ix && i < ix + w && j >= iz && j < iz + d) { add(s, n.type === 'tree' ? 'timber' : 'reeds', s.nodes[n.id] * 0.5); s.nodes[n.id] = 0; s.grow[n.id] = -1; } }
  }
  function remove(uid, lost = false, back = 0.5) {
    const b = s.bld.find((o) => o.uid === uid); if (!b || b.type === 'camp') return;
    if (b.was && b.prog < 1 && !lost) { for (const [r, n] of Object.entries(b.was.paid)) add(s, r, n); const { type, ix, iz, rot } = b.was; Object.assign(b, { type, ix, iz, rot, prog: 1 }); delete b.was; for (const p of s.ppl) if (p.site === uid) { p.site = null; p.q = []; } rebuild(); return; }   // cancelled: the old home stays
    const k = lost ? 0 : b.prog < 1 ? 1 : back; for (const [r, n] of Object.entries(BLD[b.type].cost)) if (r !== 'rds') add(s, r, n * k);
    s.bld = s.bld.filter((o) => o !== b);
    for (const p of s.ppl) if (p.job === uid || p.q.some((q) => q.uid === uid)) { if (p.job === uid) p.job = null; p.q = []; }
    rebuild();
  }
  function assign(uid, delta) {
    if (uid === BREAK_JOB) { const p = delta > 0 ? s.ppl.filter(isFree)[0] : s.ppl.find((o) => o.job === BREAK_JOB); if (!p || (delta > 0 && breakers(s) >= BREAK_SLOTS)) return false; p.job = delta > 0 ? BREAK_JOB : null; p.q = []; delete p.dig; return true; }
    const b = s.bld.find((o) => o.uid === uid); if (!b || b.prog < 1) return false;
    if (delta > 0) {
      if (workersOf(s, uid) >= (BLD[b.type].slots || 0)) return false;
      const c = centreOf(b), far = (p) => Math.hypot(p.x - c[0], p.z - c[1]) - (knack(s, p, b, '') > 1.1 ? 200 : 0), free = s.ppl.filter(isFree).sort((a, e) => far(a) - far(e))[0];   // skilled people first
      if (!free) return false; free.job = uid; free.q = []; return true;
    }
    const l = s.ppl.filter((p) => p.job === uid), w = l.find((p) => knack(s, p, b, '') <= 1.1) || l[0]; if (!w) return false; w.job = null; w.q = []; return true;
  }
  function salvage() { if (s.wagons <= 0) return false; s.wagons--; add(s, 'iron', 7); add(s, 'timber', 14); say(s, 'You broke up a wagon for its tyres and planks.'); return true; }

  /* ----- learning, ages, trade ----- */
  const canStudy = (id) => !s.study && !has(s, id) && TECH[id].age <= s.age && (!TECH[id].req || has(s, TECH[id].req)) && canAfford(s, TECH[id].cost);
  function study(id) { if (!canStudy(id)) return false; pay(s, TECH[id].cost); s.study = { id, left: TECH[id].time }; return true; }
  function advance() {
    if (!needsOf(s).every((n) => n.ok)) return false;
    if (s.age === AGES.length - 1) { if (s.won) return false; s.won = true; mark(s, '🏛️', 'We declared ourselves a town.', 'The year we became a town', 9); say(s, 'The settlement is now a town. Well done!', 'good'); return true; }
    s.age++; mark(s, '🌄', `The ${AGES[s.age - 1].name.toLowerCase()} became a ${AGES[s.age].name.toLowerCase()}.`, `The year of the ${AGES[s.age].name.toLowerCase()}`, 2); say(s, `Your settlement is now a ${AGES[s.age].name.toLowerCase()}.`, 'good'); return true;
  }
  const open = (who) => road.here(who);   // they have to be standing here to trade
  function price(who, r, buying) {
    const v = r === 'cow' ? 6 : RES[r].val, post = built(s, 'post') > 0, friend = who === 'smous' ? 0.5 : s.good[who] / 100;
    const k = buying ? (post ? 1.35 : 1.5) - 0.2 * friend - (has(s, 'treaty') ? 0.05 : 0) : (post ? 0.85 : 0.72) + 0.2 * friend + (has(s, 'treaty') ? 0.05 : 0);
    const p = v * k * (r === 'cow' || r === 'carts' ? 1 : LOT); return Math.max(1, buying ? Math.ceil(p) : Math.floor(p));
  }
  const lotOf = (r) => (r === 'cow' || r === 'carts' ? 1 : LOT);
  const kraal = () => s.bld.find((b) => b.type === 'cattle' && b.prog >= 1 && b.n < BLD.cattle.cap);
  function trade(who, r, buying) {
    if (!open(who)) return 'Not here at the moment';
    const p = price(who, r, buying), n = lotOf(r);
    if (buying) {
      if (s.rds < p) return 'Not enough rixdollars';
      if (r === 'cow') { const k = kraal(); if (!k) return 'You need a cattle kraal with space'; k.n += 1; } else { if (s.res[r] + n > capOf(s)) return 'Your stores are full'; add(s, r, n); }
      s.rds -= p;
    } else { if (s.res[r] < n) return 'You do not have enough'; s.res[r] -= n; s.rds += p; }
    s.trades++; if (who !== 'smous') s.good[who] = clamp(s.good[who] + 0.8, 0, 100);
    return '';
  }
  function gift(who) { const f = FOODS.slice().sort((a, b) => s.res[b] - s.res[a])[0]; if (s.res[f] < 12) return 'You need 12 of one food to give'; s.res[f] -= 12; s.good[who] = clamp(s.good[who] + 9, 0, 100); return ''; }

  /* ----- what people do ----- */
  // Each person has a queue of small steps: go somewhere, work for a while, do something.
  const go = (x, z) => ({ k: 'go', x, z });
  const work = (t, act, x, z) => ({ k: 'work', t, act, fx: x, fz: z });
  const act = (op, o = {}) => ({ k: 'do', op, ...o });
  const byUid = (uid) => s.bld.find((b) => b.uid === uid);
  function door(b) { // the free square in front of a building
    const [x, z] = centreOf(b), a = b.rot * Math.PI / 2, r = BLD[b.type].d + 0.7;
    return nav.nearestFree(x + Math.sin(a) * r, z + Math.cos(a) * r) || [x, z];
  }
  function goStore(p) { let best = null, bd = 1e9; for (const b of s.bld) if (BLD[b.type].store && b.prog >= 1) { const e = door(b), d = Math.hypot(e[0] - p.x, e[1] - p.z); if (d < bd) { bd = d; best = e; } } return go(best[0] + (rng(s) - 0.5) * 1.4, best[1] + (rng(s) - 0.5) * 0.8); }
  const carryK = () => (has(s, 'yoke') ? 1.3 : 1);
  function inside(b) { const { w, d } = dims(b.type, b.rot); return [X0 + (b.ix + 0.4 + rng(s) * (w - 0.8)) * CS, X0 + (b.iz + 0.4 + rng(s) * (d - 0.8)) * CS]; }

  function planJob(p, b) {
    const B = BLD[b.type]; b.why = '';
    if (B.kind === 'gather') {
      const out = B.give ? Object.keys(B.give) : [{ tree: 'timber' }[B.node] || B.node];
      if (out.every((r) => full(s, r))) { b.why = 'Stores are full'; return false; }
      const c = centreOf(b), near = NODES.filter((n) => n.type === B.node && s.nodes[n.id] >= 1 && dist(n, c) < REACH).sort((x, y) => dist(x, c) - dist(y, c)).slice(0, 4);
      if (!near.length) { b.why = 'Nothing left to gather nearby'; return false; }
      const n = pick(s, near), [x, z] = nodePos(n, s.t), a = Math.atan2(p.x - x, p.z - z) + (rng(s) - 0.5), r = n.type === 'game' ? 5 : 1.3;
      p.q = [go(x + Math.sin(a) * r, z + Math.cos(a) * r), work(B.time, { tree: 'chop', reeds: 'hoe', game: 'aim' }[n.type] || 'mine', x, z), act('take', { uid: b.uid, n: n.id })];
      return true;
    }
    if (B.kind === 'craft') {
      const r = B.recipes.findIndex((q) => Object.entries(q.in).every(([k, n]) => s.res[k] >= n + (q.keep || 0)) && !Object.keys(q.out).every((k) => full(s, k)));
      if (r < 0) { b.why = B.recipes.some((q) => Object.keys(q.out).every((k) => full(s, k))) ? 'Stores are full' : 'Waiting for ' + Object.keys(B.recipes[0].in).filter((k) => s.res[k] < B.recipes[0].in[k] + (B.recipes[0].keep || 0)).map((k) => RES[k].name.toLowerCase()).join(' and '); return false; }
      const e = door(b), c = centreOf(b), fast = has(s, 'bellows') && (b.type === 'forge' || b.type === 'smithy') ? 1.5 : 1;
      p.q = [goStore(p), act('fetch', { uid: b.uid, r }), go(...e), work(B.recipes[r].time / fast, 'hammer', ...c), act('make', { uid: b.uid, r })];
      return true;
    }
    if (B.kind === 'field') {
      const C = CROP[B.crop], [x, z] = inside(b), fast = has(s, 'plough') ? 1.5 : 1;
      if (b.stage === 'fallow') { if (!inWindow(C)) { b.why = `Planting starts in ${MONTHS[C.from]}`; return false; } p.q = [go(x, z), work(3.5, 'hoe', x, z + 1), act('plant', { uid: b.uid, n: 3.5 * fast })]; return true; }
      if (b.stage === 'ripe') { if (full(s, C.out)) { b.why = 'Stores are full'; return false; } p.q = [go(x, z), work(3.5 / fast, 'hoe', x, z + 1), act('reap', { uid: b.uid })]; return true; }
      b.why = 'Growing'; return false;
    }
    if (B.kind === 'herd') {
      if (s.away && b.type !== 'coop' && isWinter(s)) { b.why = 'Herds are at the winter grazing'; return false; }
      if (!(b.n >= 1)) { b.why = 'No animals left'; return false; }
      if (Object.keys(B.give).every((r) => full(s, r)) && !(B.cull && !full(s, 'meat'))) { b.why = 'Stores are full'; return false; }
      const e = door(b), c = centreOf(b), a = rng(s) * 6.283, g = b.type === 'coop' ? e : nav.nearestFree(e[0] + Math.sin(a) * 6, e[1] + Math.cos(a) * 6) || e;
      p.q = [go(...g), work(B.time, 'herd', ...c), go(...e), act('milk', { uid: b.uid })]; return true;
    }
    return false;
  }
  const inWindow = (C) => { const m = monthOf(s); return C.from <= C.to ? m >= C.from && m <= C.to : m >= C.from || m <= C.to; };

  function plan(p) {
    if (p.look) return danger.planHelp(p);
    if (p.hurt) { const c = campAt(), a = p.id * 2.4, e = nav.nearestFree(c[0] + Math.cos(a) * 6, c[1] + 5 + Math.sin(a) * 2) || c; p.q = [go(...e), work(8, 'rest', ...c)]; return; }
    if (p.call) { if (danger.plan(p)) return; delete p.call; }
    if (p.carry) { p.q = [goStore(p), act('drop')]; return; }
    if (p.job === BREAK_JOB && firebreak.plan(p)) return;
    const b = p.job !== null && byUid(p.job);
    if (b && planJob(p, b)) return;
    // nothing to do at work: lend a hand on a building site
    let site = null, bd = 1e9; for (const o of s.bld) if (o.prog < 1) { const c = centreOf(o), d = Math.hypot(c[0] - p.x, c[1] - p.z) + s.ppl.filter((q) => q.site === o.uid).length * 12; if (d < bd) { bd = d; site = o; } }
    p.site = site ? site.uid : null;
    if (site) {
      const c = centreOf(site), { w, d } = dims(site.type, site.rot), a = rng(s) * 6.283, e = nav.nearestFree(c[0] + Math.sin(a) * (w + 0.8), c[1] + Math.cos(a) * (d + 0.8)) || c;
      p.q = [go(...e), work(3, 'build', ...c), act('build', { uid: site.uid }), work(3, 'build', ...c), act('build', { uid: site.uid })]; return;
    }
    const home = b ? door(b) : campAt(), a = rng(s) * 6.283, r = b ? 2 : 4 + rng(s) * 5, e = nav.nearestFree(home[0] + Math.sin(a) * r, home[1] + 1 + Math.cos(a) * r) || home;
    p.q = [go(...e), work(3 + rng(s) * 3, 'idle', ...home)];
  }

  const wear = () => { s.res.tools = Math.max(0, s.res.tools - (has(s, 'riempie') ? 0.013 : 0.026)); };
  const OPS = {
    take(p, q) { const b = byUid(q.uid); if (!b) return; const B = BLD[b.type], n = Math.min(s.nodes[q.n], B.take * (B.give ? 1 : carryK())); if (n <= 0) return; s.nodes[q.n] -= n; if (s.nodes[q.n] < 1 && NODES[q.n].type === 'tree') { s.nodes[q.n] = 0; s.grow[q.n] = monthNo(s) + 18; }
      p.carry = B.give ? { ...B.give } : { [B.node === 'tree' ? 'timber' : B.node]: n }; wear(); },
    drop(p) { for (const [r, n] of Object.entries(p.carry || {})) add(s, r, n); p.carry = null; },
    fetch(p, q) { const b = byUid(q.uid), R = b && BLD[b.type].recipes[q.r]; if (!R || !Object.entries(R.in).every(([k, n]) => s.res[k] >= n)) { p.q = [work(2, 'idle', p.x, p.z + 1)]; return; } pay(s, R.in); p.hold = 1; },
    make(p, q) { const b = byUid(q.uid); p.hold = 0; if (!b) return; p.carry = { ...BLD[b.type].recipes[q.r].out }; if (!p.carry.tools) wear(); },
    build(p, q) { const b = byUid(q.uid); if (!b || b.prog >= 1) { p.q = []; return; } b.prog += (3 * (has(s, 'masonry') ? 1.3 : 1)) / BLD[b.type].bt; wear(); if (b.prog >= 1) finish(b); },
    plant(p, q) { const b = byUid(q.uid); if (!b || b.stage !== 'fallow') return; b.p += q.n / CROP[BLD[b.type].crop].plant; wear(); if (b.p >= 1) { b.stage = 'grow'; b.p = 0; b.dmg = 0; } },
    reap(p, q) { const b = byUid(q.uid); if (!b || b.stage !== 'ripe') return; const C = CROP[BLD[b.type].crop], n = Math.min(b.left, 9 * carryK()); b.left -= n; p.carry = { [C.out]: n }; for (const [r, k] of Object.entries(C.extra || {})) p.carry[r] = n * k; wear();
      if (b.left <= 0.1) { b.stage = b.type === 'orchard' ? 'grow' : 'fallow'; b.p = 0; b.dmg = 0; b.rest = b.type === 'orchard'; } },
    milk(p, q) { const b = byUid(q.uid); if (!b || b.n < 1) return; const B = BLD[b.type], k = (b.n / B.cap) * (isWinter(s) && b.type !== 'coop' ? 0.6 : 1); p.carry = {};
      for (const [r, n] of Object.entries(B.give)) p.carry[r] = n * k * (r === 'wool' && has(s, 'merino') ? 1.5 : 1);
      if (B.cull && b.n > B.cap * 0.75) { b.n -= 1; for (const [r, n] of Object.entries(B.cull)) p.carry[r] = (p.carry[r] || 0) + n; } },
  };
  function finish(b) {
    const B = BLD[b.type]; b.prog = 1; delete b.was;
    if (B.kind === 'field') Object.assign(b, { stage: 'fallow', p: 0, left: 0, dmg: 0 });
    if (B.kind === 'herd') b.n = B.start;
    say(s, `${B.name} finished.`);
    for (const p of s.ppl) if (p.site === b.uid) p.site = null;
    // fill the jobs, but keep two pairs of hands free for building
    for (let i = 0; i < (B.slots || 0) && freeHands(s) > 2; i++) assign(b.uid, 1);
  }

  const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);
  function stepPerson(p, dt, rate) {
    if (!p.q.length) { plan(p); if (!p.q.length) return; }
    const q = p.q[0];
    if (q.k === 'go') {
      p.act = 'walk';
      if (!q.path) { const to = nav.free(q.x, q.z) ? [q.x, q.z] : nav.nearestFree(q.x, q.z), from = nav.free(p.x, p.z) ? [p.x, p.z] : nav.nearestFree(p.x, p.z); if (from) [p.x, p.z] = from; q.path = (to && from && nav.route(from, to)) || null; if (!q.path) { p.q = [work(3, 'idle', p.x, p.z + 1)]; if (p.hold) p.hold = 0; return; } }
      let move = 2.5 * (has(s, 'tracks') ? 1.2 : 1) * (p.call || p.look ? 1.55 : p.hurt ? 0.6 : 1) * dt;
      while (move > 0 && q.path.length) { const [tx, tz] = q.path[0], dx = tx - p.x, dz = tz - p.z, L = Math.hypot(dx, dz); if (L <= move) { p.x = tx; p.z = tz; move -= L; q.path.shift(); } else { p.x += (dx / L) * move; p.z += (dz / L) * move; p.h = turn(p.h, Math.atan2(dx, dz), dt * 9); move = 0; } }
      if (!q.path.length) p.q.shift();
    } else if (q.k === 'work') {
      p.act = q.act; q.t -= dt * (q.act === 'idle' || q.act === 'rest' || p.call || p.look ? 1 : rate * knack(s, p, p.job === null ? null : byUid(p.job), q.act)); p.h = turn(p.h, Math.atan2(q.fx - p.x, q.fz - p.z), dt * 6); if (q.t <= 0) p.q.shift();
    } else { p.q.shift(); (OPS[q.op] || firebreak.ops[q.op] || danger.ops[q.op])(p, q); }
  }

  /* ----- seasons ----- */
  function growFields(dt) {
    const dry = s.drought > 0 && !has(s, 'furrow') ? 0.45 : s.rain > 0 ? 1.25 : 1;
    for (const b of s.bld) { if (b.stage !== 'grow') continue; const C = CROP[BLD[b.type].crop];
      if (b.type === 'orchard' && b.rest) { if (monthOf(s) === 11) b.rest = false; continue; }
      b.p += (dt / MONTH / C.grow) * dry;
      if (b.p >= 1) { b.p = 1; b.stage = 'ripe'; b.left = C.yield * (has(s, 'manure') ? 1.2 : 1) * (has(s, 'furrow') ? 1.15 : 1) * (b.type === 'orchard' && has(s, 'graft') ? 1.5 : 1) * (1 - (b.dmg || 0)); } }
  }
  const lose = (n, why) => { for (let i = 0; i < n && s.ppl.length; i++) { const p = pick(s, s.ppl), f = famOf(s, p.fam), n = f ? `${p.nm} ${f.nm}` : p.nm; say(s, `${n} ${why}`, 'bad'); mark(s, '🚶', `${n} ${why}`, 'The hungry year', 2); folk.hap(p.fam, -10); folk.gone(p); } };
  const lastDay = () => { if (popOf(s) >= 4) return; const n = popOf(s); s.over = n ? `Only ${n} ${n > 1 ? 'people are' : 'person is'} left, and that is too few to go on. They yoked the last oxen and left.` : 'Everyone has gone. The grass is growing back over the wagon tracks.'; s.crisis = null; s.ask = null; mark(s, '🌾', 'The last fire went out, and the valley was quiet again.', 'The year it ended', 9); };
  // A wagon of newcomers: a new family, or relatives of one that is here.
  function settlers(k, fresh = false) {
    const at = nav.nearestFree(-10, 52) || campAt(), kin = !fresh && (s.fam.length >= MAX_FAM || rng(s) < 0.3) && s.fam.length ? s.fam.slice().sort((a, b) => membersOf(s, a.id).length - membersOf(s, b.id).length || b.hap - a.hap)[0] : null, f = kin || newFamily(s, () => rng(s));
    for (let i = 0; i < k; i++) addPerson(s, i < 2 ? i % 2 === 1 : undefined, at, f.id); rebuild(); if (!kin) s.newFam = f.id; return f;
  }

  function week() { // four times a month
    const pop = s.ppl.length; let need = pop * 0.36, stock = foodOf(s);
    if (stock > 0) { const k = Math.min(1, need / stock); for (const f of FOODS) s.res[f] -= s.res[f] * k; }
    const was = s.hungry; s.hungry = stock < need; if (s.hungry && !was) say(s, 'There is not enough food. People are going hungry.', 'bad');
    s.cold = false;
    if (isWinter(s)) {
      const homes = s.bld.filter(homeOf).length; let fuel = (homes * 0.45 + Math.max(0, pop - (bedsOf(s) - s.wagons * 4)) * 0.22) * (has(s, 'coalfire') ? 0.5 : 1);
      if (has(s, 'coalfire') || s.res.coal > 40) { const c = Math.min(s.res.coal, fuel); s.res.coal -= c; fuel -= c; }
      const t = Math.min(s.res.timber, fuel); s.res.timber -= t; s.cold = fuel - t > 0.01; if (s.cold) say(s, 'No firewood left. The nights are bitterly cold.', 'bad');
    }
    for (const b of s.bld) { const B = BLD[b.type]; if (B.kind !== 'herd' || !(b.n > 0)) continue;
      const winter = isWinter(s) && b.type !== 'coop';
      if (winter && !s.away) { const eat = b.n * B.eats * 0.25; if (s.res.fodder >= eat) s.res.fodder -= eat; else { s.res.fodder = 0; b.n = Math.max(2, b.n * 0.975); } }
      else if (winter) b.n = Math.max(2, b.n * 0.995);
      else if (b.n >= 2) b.n = Math.min(B.cap, b.n * (s.drought > 0 ? 1.008 : 1.022) + 0.02); }
    s.health = clamp(s.health + (s.hungry ? -9 : s.cold ? -5 : (has(s, 'remedy') ? 5 : 2.5) + (s.fam.some((f) => f.skill === 'heal' && f.hap >= 30) ? 1 : 0)), 0, 100);
    s.quality += (qualityOf(s) - s.quality) * 0.35;
  }

  function month() {
    const n = monthNo(s), m = monthOf(s), pop = s.ppl.length;
    if (m === 9) { say(s, s.age ? 'Winter is here. Homes need firewood and herds need fodder.' : 'Winter is here. Homes need firewood.'); let frost = 0; for (const b of s.bld) if (BLD[b.type].kind === 'field' && CROP[BLD[b.type].crop].frost && b.stage === 'grow') { b.stage = 'fallow'; b.p = 0; frost++; } if (frost) say(s, `Frost killed ${frost} unripe ${frost > 1 ? 'crops' : 'crop'}.`, 'bad'); }
    if (m === 0) { s.winters++; s.away = false; say(s, 'Spring. You made it through the winter. Time to plant.', 'good'); if (s.winters === 1) mark(s, '❄️', 'We came through the first winter.', 'The first winter', 2); for (const b of s.bld) if (b.type === 'maize' && b.stage === 'ripe') { b.stage = 'fallow'; b.p = 0; } }
    if ((m === 5 || m === 8) && firebreak.share() < 0.6) say(s, `${m === 5 ? 'The grass is drying, and fires come from June' : 'Fires can come from next month'}. The firebreak is ${Math.floor(firebreak.share() * 100)}% cut. Put people on it in Work.`, 'bad');
    if (m === 6 && s.age >= 1 && s.bld.some((b) => b.n > 0 && b.type !== 'coop')) s.ask = 'grazing';
    if (s.drought > 0 && --s.drought === 0) say(s, 'Rain at last. The drought is over.', 'good');
    if (s.rain > 0) s.rain--;
    // clothes and evenings
    // keep: a few are always left for the town charter, and for families who ask
    const use = (r, per, keep = 0) => { const want = pop * per, got = Math.min(Math.max(0, s.res[r] - keep), want); s.res[r] -= got; return want ? got / want : 0; };
    const cl = Math.min(1, 0.7 * use('leather', 0.03, 6) + 0.7 * use('cloth', 0.035, 6)); s.clothed += (Math.max(0.2, cl) - s.clothed) * 0.6;
    const mr = Math.min(1, 0.55 * use('brandy', 0.03) + 0.65 * use('beer', 0.06) + 0.4 * use('coffee', 0.025)); s.merry += (mr - s.merry) * 0.6;
    // what grows back
    for (const nd of NODES) { if (nd.type === 'reeds' && s.grow[nd.id] !== -1) s.nodes[nd.id] = Math.min(nd.amt, s.nodes[nd.id] + (m < 8 ? 2 : 0.5)); if (nd.type === 'game') s.nodes[nd.id] = Math.min(nd.amt, s.nodes[nd.id] + 0.6 + s.nodes[nd.id] * 0.08); }
    for (const id of Object.keys(s.grow)) if (s.grow[id] > 0 && s.grow[id] <= n) { s.nodes[id] = NODES[id].amt; delete s.grow[id]; }
    for (const g of ['hlubi', 'zulu']) s.good[g] = clamp(s.good[g] + (has(s, 'treaty') ? 0.5 : -0.4), 0, 100);
    if (s.health < 25) lose(s.health < 8 ? 2 : 1, s.hungry ? 'has gone to look for food elsewhere.' : 'has fallen ill and been taken away by wagon.');
    lastDay(); if (s.over) return;
    // newcomers
    const beds = Math.min(bedsOf(s), MAX_PEOPLE) - popOf(s);
    if (beds > 0 && s.health > 45 && foodOf(s) > pop * 1.7 && rng(s) < 0.32 + s.quality / 150 + (has(s, 'nagmaal') ? 0.15 : 0)) {
      const k = Math.min(beds, 2 + Math.floor(rng(s) * (s.quality > 45 ? 4 : 2.4))); const was = s.fam.length, f = settlers(k), kin = s.fam.length === was; say(s, kin ? `A wagon came over the hill: ${k} more of ${the(f)}.` : `A wagon came over the hill. ${k > 1 ? `The ${f.nm}s have` : `${s.ppl.at(-1).nm} ${f.nm} has`} joined you.`, 'good'); if (!kin) mark(s, '🛞', `${k > 1 ? `The ${f.nm}s` : `${s.ppl.at(-1).nm} ${f.nm}`} came over the hill and stayed.`);
    }
    folk.month(n, m); firebreak.month(m); danger.month(n, m);
    if (!s.ask && !s.crisis && n - s.lastEvent >= 2 && rng(s) < 0.4) { s.lastEvent = n; happen(m); }
  }

  /* ----- chance ----- */
  const fields = (st) => s.bld.filter((b) => BLD[b.type].kind === 'field' && b.stage === st);
  const herds = (t) => s.bld.filter((b) => b.type === t && b.n > 3);
  function happen(m) {
    const o = [], y = monthNo(s);
    o.push(['rain', 1.2]);
    if (y > 7 && m < 6) o.push(['drought', 1]); if (fields('grow').length && m > 1 && m < 7) o.push(['hail', 1]);
    if (herds('coop').length || herds('sheep').length || herds('goats').length) o.push(['jackal', 1.2]); if (herds('cattle').length && y > 14) o.push(['lung', 0.8]);
    if (s.age >= 1) o.push(['water', 1.2], ['guest', 1]); if (y > 6) o.push(['sick', 0.7]);
    let r = rng(s) * o.reduce((a, b) => a + b[1], 0); let id = 'rain'; for (const [k, w] of o) { r -= w; if (r <= 0) { id = k; break; } }
    ({
      rain() { s.rain = 2; say(s, 'Soft rain for days. Crops will grow faster.', 'good'); },
      drought() { s.drought = 3; say(s, has(s, 'furrow') ? 'A drought has begun, but your furrow still runs.' : 'A drought has begun. Crops grow slowly without rain.', 'bad'); },
      hail() { const b = pick(s, fields('grow')); b.dmg = Math.min(0.7, (b.dmg || 0) + 0.4); say(s, `Hail flattened part of a ${BLD[b.type].name.toLowerCase()}.`, 'bad'); },
      jackal() { const b = pick(s, [...herds('coop'), ...herds('sheep'), ...herds('goats')]); b.n = Math.max(2, b.n - 2); say(s, `Jackals got into the ${BLD[b.type].name.toLowerCase()} and took two.`, 'bad'); },
      lung() { s.ask = 'lung'; }, water() { s.ask = 'water'; }, guest() { s.ask = 'guest'; },
      sick() { const k = has(s, 'remedy') ? 8 : 20; s.health = Math.max(20, s.health - k); say(s, `Fever is going round the settlement. Health is down by ${k}.`, 'bad'); },
    })[id]();
  }
  function answer(i) {
    const k = s.ask, o = k && ASK[k].opts[i]; if (!o || !canPick(s, o)) return; const d = s.askD || folk.cast(k) || {}; s.ask = null; s.askD = null;
    o.run(s, { rng: () => rng(s), mark: (...a) => mark(s, ...a), hap: folk.hap, later: folk.later, gone: folk.gone, trek: s.treks.find((t) => t.id === s.askTrek), say: (t, c) => say(s, t, c), add: (r, n) => add(s, r, n), herds, lose }, d); lastDay();
  }

  /* ----- time ----- */
  function step(dt) {
    if (s.over || s.ask) return;
    const m0 = monthNo(s); s.t += dt; const rate = workRate(s);
    for (const p of s.ppl.slice()) stepPerson(p, dt, rate);
    for (const p of s.help.slice()) stepPerson(p, dt, 1);
    danger.step(dt); if (s.ppl.length < 4) lastDay(); if (s.over) return;
    growFields(dt);
    if (s.study) { s.study.left -= dt * (built(s, 'school') ? 1.5 : 1) * (has(s, 'teacher') ? 1.3 : 1); if (s.study.left <= 0) { s.tech[s.study.id] = 1; say(s, `Learned: ${TECH[s.study.id].name}.`, 'good'); s.study = null; } }
    const w = Math.floor(s.t / (MONTH / 4)); if (w !== s.week) { s.week = w; week(); folk.check(); }
    if (monthNo(s) !== m0) month();
    if (!s.over) road.step(dt);
  }
  const run = (sec, dt = 0.1) => { for (let t = 0; t < sec; t += dt) step(dt); };

  rebuild();
  return { state: s, step, run, place, upgrade, whyNotUpgrade, whyNot, remove, assign, salvage, study, canStudy, advance, open, price, lotOf, trade, gift, send: road.send, whyNotSend: road.whyNotSend, answer, unlocked, folk, danger, firebreak, occupied: (i, j) => occ.get(j * N + i), get nav() { return nav; } };
}

export function cellsOf(type, ix, iz, rot) { const { w, d } = dims(type, rot), out = []; for (let j = iz; j < iz + d; j++) for (let i = ix; i < ix + w; i++) out.push(j * N + i); return out; }

/* ---------- decisions ---------- */
export const canPick = (s, o) => (!o.food || foodOf(s) >= o.food) && (!o.rds || s.rds >= o.rds);
const say2 = (v, s) => (typeof v === 'function' ? v(s, s.askD || {}) : v);
// The question on screen, with names filled in.
export const askOf = (s) => { const a = ASK[s.ask]; return { em: a.em, title: say2(a.title, s), text: say2(a.text, s), opts: a.opts.map((o) => ({ t: say2(o.t, s), d: o.d, ok: canPick(s, o) })) }; };
export const ASK = {
  ...STORY,
  grazing: { em: '🐂', title: 'Autumn grazing', text: 'The grass here turns sour in winter. Do the herds stay, or trek to the warmer low country?', opts: [
    { t: 'Trek to the low country', d: 'No fodder needed, but no milk or wool until spring.', run: (s, h) => { s.away = true; h.say('The herds will trek to winter grazing in June.'); } },
    { t: 'Keep them here', d: 'They keep producing, but eat fodder all winter.', run: (s, h) => { s.away = false; h.say('The herds stay. Save your fodder.'); } }] },
  water: { em: '💧', title: 'Sharing the river', text: 'Families from a Hlubi homestead have watered their cattle at this drift for generations. They ask to keep using it.', opts: [
    { t: 'Agree, and set shared days', d: 'Goodwill rises. You give 8 timber for a shared trough.', run: (s, h) => { s.res.timber = Math.max(0, s.res.timber - 8); s.good.hlubi = Math.min(100, s.good.hlubi + 15); h.later(6 + h.rng() * 4, 'drift'); h.mark('💧', 'We agreed to share the drift with the Hlubi homestead.'); h.say('You share the drift. Goodwill has grown.', 'good'); } },
    { t: 'Refuse', d: 'Goodwill falls sharply. They may stop trading with you.', run: (s, h) => { s.good.hlubi = Math.max(0, s.good.hlubi - 25); s.good.zulu = Math.max(0, s.good.zulu - 8); h.mark('💧', 'We turned our Hlubi neighbours away from the drift.'); h.say('You turned them away. Word travels up the valley.', 'bad'); } }] },
  guest: { em: '🔥', title: 'Travellers at the fire', text: 'Zulu traders on a long road ask for a meal and a night by your fire.', opts: [
    { t: 'Welcome them', d: 'Costs 8 food. Goodwill rises.', run: (s, h) => { let n = 8; for (const f of FOODS) { const k = Math.min(n, s.res[f]); s.res[f] -= k; n -= k; } s.good.zulu = Math.min(100, s.good.zulu + 13); h.add('hides', 3); h.say('They left at sunrise, and gave you three hides.', 'good'); } },
    { t: 'Send them on', d: 'Goodwill falls a little.', run: (s, h) => { s.good.zulu = Math.max(0, s.good.zulu - 9); h.say('The traders walked on into the dark.'); } }] },
  flood: { em: '🌊', title: 'The Tugela is in flood', text: 'Your wagon has reached the drift, and the river is brown and fast. The crew must choose.', opts: [
    { t: 'Wait for the water to drop', d: 'Safe, but the journey takes about a month longer.', run: (s, h) => { if (h.trek) { h.trek.left += MONTH; h.trek.total += MONTH; } h.say('The wagon has outspanned beside the Tugela to wait.'); } },
    { t: 'Cross now', d: 'It may go well. You may lose half the load.', run: (s, h) => { if ((s.rs >>> 3) % 2) { if (h.trek) for (const r of Object.keys(h.trek.load)) h.trek.load[r] = Math.floor(h.trek.load[r] / 2); h.say('The wagon tipped in the river. Half the load is gone.', 'bad'); } else h.say('The oxen pulled hard, and the wagon is across.', 'good'); } }] },
  lung: { em: '🐄', title: 'Lung sickness', text: 'Some of the cattle are coughing. It could spread through the whole kraal.', opts: [
    { t: 'Slaughter the sick ones', d: 'Lose 3 cattle, but get some meat and hides.', run: (s, h) => { const b = h.herds('cattle')[0]; if (b) b.n = Math.max(2, b.n - 3); h.add('meat', 20); h.add('hides', 4); h.say('The sickness was stopped.'); } },
    { t: 'Wait and see', d: 'It may pass. It may take half the herd.', run: (s, h) => { if ((s.rs >>> 3) % 2) { for (const b of h.herds('cattle')) b.n = Math.max(2, b.n * 0.5); h.say('Lung sickness took half the cattle.', 'bad'); } else h.say('The cattle recovered.', 'good'); } }] },
};
