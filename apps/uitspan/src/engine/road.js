// Everything that travels: traders who come to the settlement, and wagons you send to the towns.
// Positions are part of the saved state. Plain JavaScript, no DOM, no three.js.
import { MONTH, RES, TOWNS, LOT, WAGON_LOAD, PARTNERS } from './data.js';
import { famOf } from './folk.js';
import { mark } from './chronicle.js';
import { N, X0, CS, CAMP, GROUND, NODES, cellAt, cellCentre } from './map.js';

const SPEED = 3;                       // metres a second, for wagons and walkers alike
export const CREW = 2, MAX_TREKS = 2;
const GATE = { south: [-10, 60], smous: [-10, 60], hlubi: [2, -58], zulu: [58, 34] };   // where each road enters the valley
const HELLO = { smous: 'The smous has outspanned beside you. Open Trade to see his wagon.', hlubi: 'Hlubi traders have arrived with iron and grain.', zulu: 'Zulu traders have arrived with cattle.' };
const BYE = { smous: 'The smous has packed up and moved on.', hlubi: 'The Hlubi traders have set off for home.', zulu: 'The Zulu traders have set off for home.' };
const campXZ = [X0 + (CAMP.ix + 2) * CS, X0 + (CAMP.iz + 2) * CS];

export const awayOf = (s) => (s.treks || []).reduce((n, t) => n + t.crew.length, 0);
export const unitsOf = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export const townPrice = (town, r, buying) => { const p = RES[r].val * LOT * TOWNS[town][buying ? 'buy' : 'sell']; return buying ? Math.ceil(p) : Math.floor(p); };
const worth = (town, o, buying) => Object.entries(o).reduce((n, [r, q]) => n + (q / LOT) * townPrice(town, r, buying), 0);
export function quote(town, load, shop) { const earn = worth(town, load, false), cost = worth(town, shop, true); return { earn, cost, purse: Math.max(0, cost - earn), out: unitsOf(load), back: unitsOf(shop) }; }

export function createRoad(s, { nav, occ, rng, say, built }) {
  const ready = (p) => p.job === null && !p.hurt && !p.call, trader = (p) => (famOf(s, p.fam)?.skill === 'trade' ? 1 : 0);
  // Should this trader be in the valley right now?
  function due(who) {
    const m = s.t / MONTH, post = built(s, 'post') > 0;
    if (who === 'smous') return post || (m % 4 >= 1 && m % 4 < 3.4);
    if (s.age < 1 || s.good[who] < 20) return false;
    return (m + (who === 'zulu' ? 1.5 : 0)) % 3 < 1 + s.good[who] / 100 + (post ? 0.5 : 0);
  }
  const gate = (k) => nav().nearestFree(...GATE[k]) || campXZ;

  // An open patch near the trading post, or near the camp.
  function pitch(me) {
    const post = s.bld.find((b) => b.type === 'post' && b.prog >= 1), [cx, cz] = post ? [X0 + (post.ix + 1.5) * CS, X0 + (post.iz + 1.5) * CS] : campXZ;
    const start = { smous: 1.7, hlubi: 3.6, zulu: 5.4 }[me.who], others = s.vis.filter((v) => v !== me);
    for (let r = me.who === 'smous' ? 10 : 13; r < 50; r += 2) for (let k = 0; k < 20; k++) {
      const a = start + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.314, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, [i, j] = cellAt(x, z); let ok = true;
      for (let q = -2; q <= 2 && ok; q++) for (let w = -2; w <= 2; w++) if (i + q < 1 || j + w < 1 || i + q >= N - 1 || j + w >= N - 1 || GROUND[(j + w) * N + i + q] !== 0 || occ().has((j + w) * N + i + q)) { ok = false; break; }
      if (!ok || others.some((v) => Math.hypot(v.to[0] - x, v.to[1] - z) < 9) || NODES.some((n) => n.type !== 'game' && s.nodes[n.id] > 0 && Math.hypot(n.x - x, n.z - z) < 4)) continue;
      return cellCentre(i, j);
    }
    return nav().nearestFree(cx, cz + 9) || campXZ;
  }

  // Walk along the route. True once there. If the way is blocked completely, arrive anyway so nobody is stuck.
  function move(v, dt) {
    if (!v.path) { const a = nav().nearestFree(v.x, v.z), b = nav().nearestFree(...v.to); if (a) [v.x, v.z] = a; v.path = (a && b && nav().route(a, b)) || [v.to.slice()]; }
    let left = SPEED * dt;
    while (left > 0 && v.path.length) { const [tx, tz] = v.path[0], dx = tx - v.x, dz = tz - v.z, L = Math.hypot(dx, dz); if (L > 0.01) v.h = Math.atan2(dx, dz); if (L <= left) { v.x = tx; v.z = tz; left -= L; v.path.shift(); } else { v.x += (dx / L) * left; v.z += (dz / L) * left; left = 0; } }
    return !v.path.length;
  }
  const head = (v, st, to) => { v.st = st; v.to = to; delete v.path; };

  function visitors(dt) {
    for (const who of Object.keys(PARTNERS)) {
      const v = s.vis.find((o) => o.who === who), want = due(who);
      if (!v) { if (want) { const [x, z] = gate(who), n = { who, x, z, h: 0, st: 'in', to: [x, z] }; n.to = pitch(n); s.vis.push(n); } continue; }
      if (want && v.st === 'out') head(v, 'in', pitch(v));
      if (!want && v.st !== 'out') { if (v.st === 'here') say(s, BYE[who]); head(v, 'out', gate(who)); }
      if (v.st === 'here') continue;
      if (move(v, dt)) { if (v.st === 'out') s.vis = s.vis.filter((o) => o !== v); else { v.st = 'here'; say(s, HELLO[who], 'good'); } }
    }
  }
  const here = (who) => s.vis.some((v) => v.who === who && v.st === 'here') && (who === 'smous' || s.good[who] >= 20);

  /* ----- journeys to town ----- */
  function whyNotSend(town, load, shop) {
    const T = TOWNS[town], q = quote(town, load, shop);
    if (s.age < T.age) return 'Your settlement is too young for this road';
    if (s.treks.length >= MAX_TREKS) return 'Two wagons are already on the road';
    if (s.wagons < 1 && s.res.carts < 1) return 'You have no wagon to send';
    if (s.ppl.filter(ready).length < CREW) return `You need ${CREW} free hands. Take someone off a job in Work`;
    if (s.ppl.length < CREW + 4) return 'Too few people would be left at home';
    if (!q.out && !q.back) return 'Load something to sell, or choose something to bring back';
    if (q.out > WAGON_LOAD || q.back > WAGON_LOAD) return `A wagon carries ${WAGON_LOAD}`;
    for (const [r, n] of Object.entries(load)) if (!T.buys.includes(r) || n < 0 || n % LOT || s.res[r] < n) return `Not enough ${RES[r].name.toLowerCase()}`;
    for (const [r, n] of Object.entries(shop)) if (!T.sells.includes(r) || n < 0 || n % LOT) return 'They do not sell that';
    if (s.rds < q.purse) return `You need ${q.purse} rixdollars for that shopping`;
    return '';
  }
  function send(town, load, shop) {
    const why = whyNotSend(town, load, shop); if (why) return why;
    const q = quote(town, load, shop), cart = s.res.carts >= 1; for (const [r, n] of Object.entries(load)) s.res[r] -= n; s.rds -= q.purse;
    if (cart) s.res.carts--; else s.wagons--;     // a new wagon goes first, because people sleep in the old ones
    const crew = s.ppl.filter(ready).sort((a, b) => trader(b) - trader(a) || (a.carry ? 1 : 0) - (b.carry ? 1 : 0)).slice(0, CREW);
    for (const p of crew) { for (const [r, n] of Object.entries(p.carry || {})) s.res[r] += n; Object.assign(p, { q: [], carry: null, hold: 0, site: null, act: 'idle' }); }
    s.ppl = s.ppl.filter((p) => !crew.includes(p));
    const [x, z] = nav().nearestFree(campXZ[0], campXZ[1] + 7) || campXZ, total = TOWNS[town].months * MONTH;
    s.treks.push({ id: s.uid++, town, load: { ...load }, shop: { ...shop }, purse: q.purse, crew, cart, x, z, h: 0, st: 'out', to: gate('south'), left: total, total, luck: 1, rolled: false, sold: false });
    say(s, `${crew.map((p) => p.nm).join(' and ')} have set off for ${TOWNS[town].name}.`); return '';
  }
  function trouble(t) { // one thing happens on the way there
    const m = Math.floor(s.t / MONTH) % 12, name = TOWNS[t.town].name, r = rng(s);
    if (m >= 2 && m <= 6 && r < 0.45) { s.ask = 'flood'; s.askTrek = t.id; return; }
    if (r < 0.55) { t.left += MONTH * 0.6; t.total += MONTH * 0.6; say(s, `Your wagon broke a wheel on the road to ${name}. It will be back later than planned.`, 'bad'); }
    else if (r < 0.7) { t.luck = 1.25; say(s, `Good prices in ${name} this season. Your wagon should earn more.`, 'good'); }
    else if (r < 0.82) { t.luck = 0.8; say(s, `Too many wagons reached ${name} at once. Prices are low.`, 'bad'); }
  }
  function market(t) {
    t.sold = true; let n = 0; t.earned = Math.floor(worth(t.town, t.load, false) * t.luck * (t.crew.some(trader) ? 1.15 : 1)); t.purse += t.earned; const got = {};
    for (const q of Object.values(t.load)) if (q > 0) n++;
    for (const [r, q] of Object.entries(t.shop)) { const p = townPrice(t.town, r, true); let k = 0; while (k < q && t.purse >= p) { t.purse -= p; k += LOT; } if (k) { got[r] = k; n++; } }
    t.short = unitsOf(got) < unitsOf(t.shop); t.got = got; t.load = {}; s.trades += n;
  }
  function home(t) {
    for (const [r, n] of Object.entries(t.got)) s.res[r] += n; s.rds += t.purse; if (t.cart) s.res.carts++; else s.wagons++;
    t.crew.forEach((p, i) => { Object.assign(p, { x: t.x + (i ? 1 : -1), z: t.z, h: t.h, job: null, q: [], act: 'idle' }); s.ppl.push(p); });
    s.treks = s.treks.filter((o) => o !== t); if (!s.firstTrek) { s.firstTrek = 1; mark(s, '🐂', `The first wagon came home from ${TOWNS[t.town].name}.`, 'The year of the open road', 2); }
    const list = [...(t.purse >= 1 ? [`${Math.floor(t.purse)} rixdollars`] : []), ...Object.entries(t.got).map(([r, n]) => `${n} ${RES[r].name.toLowerCase()}`)];
    say(s, `The wagon is back from ${TOWNS[t.town].name} with ${list.length ? list.join(', ') : 'nothing to show for it'}.${t.short ? ' There was not enough money for everything on the list.' : ''}`, 'good');
  }
  function treks(dt) {
    for (const t of s.treks.slice()) {
      if (t.st === 'out') { if (move(t, dt)) t.st = 'road'; continue; }
      if (t.st === 'in') { if (move(t, dt)) home(t); continue; }
      if (!t.rolled && t.left < t.total * 0.75) { if (s.ask) continue; t.rolled = true; trouble(t); if (s.ask) return; }
      t.left -= dt; if (!t.sold && t.left < t.total * 0.5) market(t);
      if (t.left <= 0) { if (!t.sold) market(t); [t.x, t.z] = gate('south'); head(t, 'in', nav().nearestFree(campXZ[0], campXZ[1] + 7) || campXZ); }
    }
  }
  // Buildings changed: find new routes, and move camped traders off ground that is now taken.
  function rerouted() {
    for (const v of [...s.vis, ...s.treks]) delete v.path;
    for (const v of s.vis) if (v.st !== 'out') { const [i, j] = cellAt(...v.to); let ok = true; for (let q = -2; q <= 2; q++) for (let w = -2; w <= 2; w++) if (occ().has((j + w) * N + i + q)) ok = false; if (!ok) { const was = v.st, to = pitch(v); if (to[0] !== v.to[0] || to[1] !== v.to[1]) { head(v, was === 'here' ? 'here' : 'in', to); if (was === 'here') { [v.x, v.z] = to; } } } }
  }
  return { step(dt) { visitors(dt); treks(dt); }, here, send, whyNotSend, rerouted };
}
