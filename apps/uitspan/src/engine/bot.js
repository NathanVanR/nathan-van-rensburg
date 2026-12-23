// A simple player that follows a sensible plan. Used by the tests to prove the game can be won, and for balance.
import { BLD, TECH } from './data.js';
import { N, NODES, cellAt, CAMP, riverX, X0, CS } from './map.js';
import { unitsOf } from './road.js';
import { BREAK_JOB, breakers } from './firebreak.js';
import { createSim, newGame, needsOf, freeHands, workersOf, canAfford, bedsOf, foodOf, monthNo, centreOf, askOf } from './sim.js';

export function findSpot(sim, type) {
  const B = BLD[type]; let cx = CAMP.ix + 1, cz = CAMP.iz + 2;
  if (B.node) { const c = [2, 6]; const n = NODES.filter((q) => q.type === B.node && sim.state.nodes[q.id] >= 4).sort((a, b) => Math.hypot(a.x - c[0], a.z - c[1]) - Math.hypot(b.x - c[0], b.z - c[1])); if (!n.length) return null; const q = n[Math.min(n.length - 1, 5)]; [cx, cz] = cellAt(q.x + (c[0] - q.x) * 0.2, q.z + (c[1] - q.z) * 0.2); }
  if (B.water) cx = cellAt(riverX(X0 + cz * CS) - 6, 0)[0];
  for (let r = 0; r < 30; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const i = cx + di, j = cz + dj; if (sim.whyNot(type, i, j, 0)) continue;
    // leave a one-square lane round every building
    let ok = true; for (let b = j - 1; b <= j + B.d && ok; b++) for (let a = i - 1; a <= i + B.w; a++) if (sim.occupied(a, b)) { ok = false; break; }
    if (ok) return [i, j];
  }
  return null;
}

const PLAN = [
  ['wood', 1], ['reed', 1], ['maize', 1], ['hut', 1], ['hunt', 1], ['veg', 1], ['hut', 3], ['coop', 1], ['maize', 2], ['hut', 4], ['store', 1],
  ['forge', 1], ['quarry', 1], ['goats', 1], ['cattle', 1], ['hut', 6], ['claypit', 1], ['sheep', 1], ['maize', 3], ['veg', 2], ['well', 1], ['hut', 7],
  ['tannery', 1], ['wheat', 1], ['clayhouse', 2], ['horsemill', 1], ['post', 1], ['coalpit', 1], ['orchard', 1], ['smithy', 1], ['clayhouse', 4], ['maize', 4], ['store', 2], ['wood', 2],
  ['church', 1], ['weaver', 1], ['school', 1], ['still', 1], ['wheat', 2], ['clayhouse', 6], ['stonehouse', 2], ['watermill', 1], ['orchard', 2], ['stonehouse', 3], ['cattle', 2],
  ['brewery', 1], ['market', 1], ['stonehouse', 5], ['townhall', 1], ['wheat', 3], ['stonehouse', 8],
];
const LEARN = ['bible', 'riempie', 'manure', 'yoke', 'plough', 'bellows', 'treaty', 'remedy', 'nagmaal', 'breaks', 'tracks', 'furrow', 'merino', 'coalfire', 'teacher', 'masonry', 'graft', 'charter'];

// Look after people: give families what they ask for, and send enough hands to every danger.
function mind(sim) {
  const s = sim.state, c = s.crisis, D = sim.danger;
  for (const f of s.fam) if (f.want?.k === 'give' && s.res[f.want.r] > f.want.n * 1.5) sim.folk.give(f.id);
  for (const f of s.fam) if (f.warn) sim.folk.parcel(f.id); if (s.fam.some((f) => f.warn) && foodOf(s) > s.ppl.length * 4) sim.folk.feast();
  if (s.t > 40 * 4 && freeHands(s) > 1 && breakers(s) < 2) sim.assign(BREAK_JOB, 1);
  if (!c) return; const want = Math.min(30, Math.ceil(s.ppl.length * 0.6)); if (D.called() < want) D.call(want - D.called());
  if (c.k === 'lions' && D.special().ok && s.res.timber > 30) D.doSpecial();
}

export function act(sim, careless = false) {
  const s = sim.state;
  if (s.ask) sim.answer(askOf(s).opts.findIndex((o) => o.ok));
  if (!careless) mind(sim);
  if (needsOf(s).every((n) => n.ok)) sim.advance();
  for (const id of LEARN) if (sim.canStudy(id)) { sim.study(id); break; }
  const asked = s.fam.find((f) => f.want?.k === 'build' && sim.unlocked(f.want.type) && !s.bld.some((b) => b.type === f.want.type && b.prog < 1));
  if (!careless && asked && canAfford(s, BLD[asked.want.type].cost) && s.bld.filter((b) => b.prog < 1).length < 2) { const p = findSpot(sim, asked.want.type); if (p) sim.place(asked.want.type, p[0], p[1], 0); }
  if (s.bld.filter((b) => b.prog < 1).length < 2) for (const [type, n] of PLAN) {
    if (s.bld.filter((b) => b.type === type).length >= n) continue;
    if (!sim.unlocked(type)) continue;
    if (BLD[type].beds && bedsOf(s) > s.ppl.length + 10) continue;
    if (canAfford(s, BLD[type].cost)) { const p = findSpot(sim, type); if (p) sim.place(type, p[0], p[1], 0); }
    break;
  }
  // food first, then everything else
  const order = ['veg', 'maize', 'hunt', 'wood', 'wheat', 'reed', 'coop', 'goats', 'cattle', 'forge', 'smithy', 'quarry', 'claypit', 'tannery', 'horsemill', 'watermill', 'weaver', 'orchard', 'sheep', 'still', 'brewery', 'coalpit'];
  for (const t of order) for (const b of s.bld) if (b.type === t && b.prog >= 1) while (freeHands(s) > 1 && workersOf(s, b.uid) < BLD[t].slots && sim.assign(b.uid, 1));
  if (sim.open('smous')) {
    for (const r of ['hides', 'wool', 'brandy', 'leather', 'cloth', 'beer', 'dairy']) { const keep = { hides: 14, leather: 20, cloth: 20, brandy: 16, beer: 30, wool: 20, dairy: 60 }[r]; if (s.res[r] > keep + 5) sim.trade('smous', r, false); }
    if (s.res.timber < 60 && s.rds > 40) for (let i = 0; i < 8; i++) sim.trade('smous', 'timber', true);
    if (s.res.iron < 12 && s.rds > 30) sim.trade('smous', 'iron', true);
    if (s.res.tools < s.ppl.length * 0.4 && s.rds > 25) sim.trade('smous', 'tools', true);
  }
}

// Send surplus to town outside the planting and harvest months.
export function journey(sim) {
  const s = sim.state, m = monthNo(s) % 12; if (s.age < 1 || s.treks.length || freeHands(s) < 3 || (m < 4 || m === 6 || m === 7)) return;
  const load = {}, keep = { hides: 14, wool: 12, leather: 20, brandy: 16, beer: 30, dairy: 40, wheat: 60 };
  for (const r of Object.keys(keep)) { const n = Math.min(60 - unitsOf(load), Math.floor(Math.max(0, s.res[r] - keep[r]) / 5) * 5); if (n > 0) load[r] = n; }
  if (unitsOf(load) >= 25) sim.send(s.age >= 2 && s.res.iron > 15 ? 'port' : 'pmb', load, s.res.iron < 20 ? { iron: 10, coffee: 5 } : { coffee: 10 });
}

export function play(seed, years = 14, watch, careless = false) {
  const sim = createSim(newGame(seed)), s = sim.state, ages = [0];
  let last = -1;
  while (!s.over && !s.won && monthNo(s) < years * 12) {
    act(sim, careless); journey(sim); sim.run(2.5, 0.125);
    while (ages.length <= s.age) ages.push(monthNo(s));
    if (watch && monthNo(s) !== last && (last = monthNo(s)) % 3 === 0) watch(s, sim);
  }
  return { s, sim, ages };
}
export const brief = (s) => `m${monthNo(s)} age${s.age} pop${s.ppl.length}/${bedsOf(s)} food${foodOf(s) | 0} q${s.quality | 0} h${s.health | 0} free${freeHands(s)} rds${s.rds | 0} ` + ['timber', 'reeds', 'stone', 'clay', 'iron', 'tools', 'hides', 'leather', 'cloth', 'fodder', 'wheat'].map((r) => r + (s.res[r] | 0)).join(' ');
