// Pure game rules: no DOM, no three.js. Everything here is deterministic and unit-tested.
import { ITEM, EXISTING } from './catalog.js';
import { SCALE } from './map.js';

export const NIGHTS = 14;
export const BUDGETS = { real: 400000, dream: 5000000 };
export const REFUND = 0.7;

export function newGame(mode = 'real') {
  return { v: 1, scale: SCALE, mode, budget: BUDGETS[mode], spent: 0, items: [], next: 1 };
}

// rot counts quarter turns: 0, 0.5, 1 … 3.5, so halves are the diagonals. Items turn about the grid's Y axis.
const diagonal = (rot) => rot % 1 !== 0;

// The square or rectangle of cells an item is anchored and centred on.
export const dims = (type, rot) => {
  const it = ITEM[type];
  if (diagonal(rot)) { const n = Math.max(1, Math.floor((it.w + it.d) * Math.SQRT1_2)); return { w: n, d: n }; }
  return rot % 2 ? { w: it.d, d: it.w } : { w: it.w, d: it.d };
};

// The cells an item blocks. On a diagonal these are the cells whose middle falls inside the turned footprint.
// A thin item becomes a corner-to-corner line, which guests cannot slip through because they never cut a blocked corner.
export function cellsOf(type, ix, iz, rot) {
  const { w, d } = dims(type, rot), out = [];
  if (!diagonal(rot)) {
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) out.push([ix + i, iz + j]);
    return out;
  }
  const it = ITEM[type], a = rot * Math.PI / 2, cos = Math.cos(a), sin = Math.sin(a);
  for (let j = -2; j < d + 2; j++) for (let i = -2; i < w + 2; i++) {
    const x = i + 0.5 - w / 2, z = j + 0.5 - d / 2;
    if (Math.abs(x * cos - z * sin) <= it.w / 2 + 0.1 && Math.abs(x * sin + z * cos) <= it.d / 2 + 0.1) out.push([ix + i, iz + j]);
  }
  return out;
}

// World centre of an item's footprint.
export function centreOf(site, type, ix, iz, rot) {
  const { w, d } = dims(type, rot);
  return [site.x0 + (ix + w / 2) * site.cs, site.z0 + (iz + d / 2) * site.cs];
}

// Which anchor cell puts the footprint's middle nearest to a world point.
export function anchorAt(site, type, x, z, rot) {
  const { w, d } = dims(type, rot);
  return [Math.round((x - site.x0) / site.cs - w / 2), Math.round((z - site.z0) / site.cs - d / 2)];
}

export function occupiedSet(site, state, ignoreUid = null) {
  const s = new Set();
  for (const it of state.items) {
    if (it.uid === ignoreUid) continue;
    for (const [i, j] of cellsOf(it.type, it.ix, it.iz, it.rot)) s.add(j * site.nx + i);
  }
  return s;
}

export function canPlace(site, state, type, ix, iz, rot, ignoreUid = null) {
  const it = ITEM[type], occ = occupiedSet(site, state, ignoreUid);
  let lo = Infinity, hi = -Infinity;
  for (const [i, j] of cellsOf(type, ix, iz, rot)) {
    if (i < 0 || j < 0 || i >= site.nx || j >= site.nz) return { ok: false, why: 'Outside the property' };
    const k = j * site.nx + i, g = site.ground[k];
    if (g !== 1) return { ok: false, why: site.reason[k] || 'Not buildable' };
    if (occ.has(k)) return { ok: false, why: 'Something is already here' };
    const [x, z] = site.cellCentre(i, j), h = site.terrain.heightAt(x, z);
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  if (hi - lo > it.flat) return { ok: false, why: 'The ground is too uneven here' };
  return { ok: true, why: '', ground: (lo + hi) / 2 };
}

export const cash = (s) => s.budget - s.spent;

export function place(site, state, type, ix, iz, rot) {
  const it = ITEM[type];
  if (!it) return { ok: false, why: 'Unknown item' };
  if (cash(state) < it.cost) return { ok: false, why: 'Not enough budget' };
  const c = canPlace(site, state, type, ix, iz, rot);
  if (!c.ok) return c;
  const uid = state.next;
  return { ok: true, state: { ...state, spent: state.spent + it.cost, next: uid + 1, items: [...state.items, { uid, type, ix, iz, rot }] }, uid };
}

export function sell(state, uid) {
  const it = state.items.find((i) => i.uid === uid);
  if (!it) return state;
  return { ...state, spent: state.spent - Math.round(ITEM[it.type].cost * REFUND), items: state.items.filter((i) => i.uid !== uid) };
}

// Moving or turning an item costs nothing.
export function reposition(site, state, uid, ix, iz, rot) {
  const it = state.items.find((i) => i.uid === uid);
  if (!it) return { ok: false, why: 'Missing' };
  const c = canPlace(site, state, it.type, ix, iz, rot, uid);
  if (!c.ok) return c;
  return { ok: true, state: { ...state, items: state.items.map((i) => (i.uid === uid ? { ...i, ix, iz, rot } : i)) } };
}

const sat = (x, k) => 1 - Math.exp(-x / k);

// Scores the layout the way a festival night would go. All numbers are estimates meant to rank layouts, not predict takings.
export function evaluate(state) {
  const t = { light: 0, wow: 0, fun: 0, food: 0, foodRev: 0, market: 0, marketRev: 0, act: 0, actRev: 0, toilets: 0, seats: 0, run: 0 };
  const cats = new Set();
  for (const e of EXISTING) { t.fun += e.fun; t.wow += e.wow; t.act += e.act; t.actRev += e.act * e.spend; }
  for (const p of state.items) {
    const it = ITEM[p.type];
    cats.add(it.cat === 'dream' || it.cat === 'stage' ? 'fun' : it.cat);
    t.light += it.light; t.wow += it.wow; t.fun += it.fun; t.toilets += it.toilets; t.seats += it.seats; t.run += it.run;
    t.food += it.food; t.foodRev += it.food * it.spend;
    t.market += it.market; t.marketRev += it.market * it.spend;
    t.act += it.act; t.actRev += it.act * it.spend;
    if (it.light >= 3 || it.cat === 'trees') cats.add('lights');
  }
  const sparkle = 300 * sat(t.light, 90), wow = 200 * sat(t.wow, 70), fun = 200 * sat(t.fun, 60);
  const variety = 100 * Math.min(1, cats.size / 6);
  const g0 = 40 + 1.6 * (sparkle + wow + fun + variety);
  const needFood = g0 * 0.65, needLoo = g0 * 0.7, needSeats = g0 / 60;
  const food = 120 * Math.min(1, t.food / needFood), loos = 60 * Math.min(1, t.toilets / needLoo), seats = 20 * Math.min(1, t.seats / needSeats);
  const rating = Math.round(sparkle + wow + fun + variety + food + loos + seats);
  const guests = Math.round(40 + 1.6 * rating);
  const donations = guests * 25;
  const foodBuyers = Math.min(guests * 0.65, t.food), foodProfit = t.food ? foodBuyers * (t.foodRev / t.food) * 0.35 : 0;
  const marketBuyers = Math.min(guests * 0.2, t.market), marketProfit = t.market ? marketBuyers * (t.marketRev / t.market) * 0.4 : 0;
  const players = Math.min(guests * 0.35, t.act), actProfit = t.act ? players * (t.actRev / t.act) * 0.7 : 0;
  const running = t.run + 1500 + guests * 1.5;
  const night = Math.round(donations + foodProfit + marketProfit + actProfit - running);
  const season = night * NIGHTS;
  const net = season - state.spent;
  const parts = { sparkle: Math.round(sparkle), wow: Math.round(wow), fun: Math.round(fun), variety: Math.round(variety), food: Math.round(food), comfort: Math.round(loos + seats) };
  const tips = [];
  if (t.food < needFood * 0.8) tips.push('Guests are queuing for food. Add a stall.');
  if (t.toilets < needLoo * 0.8) tips.push('Not enough toilets for the crowd.');
  if (t.seats < needSeats * 0.5) tips.push('A few benches would help.');
  if (sparkle < 120) tips.push('It needs more lights. Try trees and candy canes.');
  if (wow < 60) tips.push('Add something big for the wow factor.');
  if (fun < 60) tips.push('Give guests something to do besides walk around.');
  return { rating, guests, night, season, net, spent: state.spent, parts, tips, totals: t };
}

export const stars = (rating) => Math.round((rating / 1000) * 5 * 2) / 2;

export const serialize = (s) => JSON.stringify(s);
export function deserialize(str) {
  try {
    const s = JSON.parse(str);
    if (s && s.v === 1 && Array.isArray(s.items)) return s;
  } catch { /* fall through */ }
  return null;
}

export const money = (n) => (n < 0 ? '-' : '') + 'R ' + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// A layout saved on a map of another size keeps everything in the same place relative to the property.
// Whatever no longer fits anywhere nearby is refunded in full.
export function fitToMap(site, state) {
  const from = state.scale || 1;
  if (from === SCALE) return state;
  const k = SCALE / from, old = { x0: 2 * Math.round((-230 * from) / 2), z0: 2 * Math.round((-210 * from) / 2), cs: 2 };
  let next = { ...state, scale: SCALE, items: [], path: (state.path || []).map(([x, z]) => [x * k, z * k]) };
  for (const it of state.items) {
    const [x, z] = centreOf(old, it.type, it.ix, it.iz, it.rot), [ix, iz] = anchorAt(site, it.type, x * k, z * k, it.rot);
    let spot = null;
    for (let r = 0; r < 20 && !spot; r++) for (let dj = -r; dj <= r && !spot; dj++) for (let di = -r; di <= r && !spot; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) === r && canPlace(site, next, it.type, ix + di, iz + dj, it.rot).ok) spot = { ...it, ix: ix + di, iz: iz + dj };
    }
    if (spot) next = { ...next, items: [...next.items, spot] };
    else next = { ...next, spent: next.spent - ITEM[it.type].cost };
  }
  return next;
}
