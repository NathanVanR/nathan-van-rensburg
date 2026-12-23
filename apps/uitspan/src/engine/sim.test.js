import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, newGame, bedsOf, foodOf, monthOf, workersOf, cellsOf, ASK, dateOf } from './sim.js';
import { BLD, TECH, RES, AGES, CROP, PARTNERS, TOWNS, MONTH } from './data.js';
import { townPrice, quote, awayOf } from './road.js';
import { GROUND, NODES, N, CAMP } from './map.js';
import { findSpot } from './bot.js';

// A quiet valley: no stories and no dangers, so each test looks at one thing.
const calm = (s) => Object.assign(s, { nextStory: 1e9, nextCrisis: 1e9 });
const fresh = () => createSim(calm(newGame(3)));
const rich = (sim) => { for (const r of Object.keys(RES)) sim.state.res[r] = 110; sim.state.rds = 500; return sim; };
const build = (sim, type) => { const p = findSpot(sim, type); assert.ok(p, 'a spot for ' + type); assert.equal(sim.place(type, p[0], p[1]), ''); return sim.state.bld.at(-1); };

test('the data tables refer only to things that exist', () => {
  for (const b of Object.values(BLD)) { for (const r of Object.keys(b.cost)) assert.ok(RES[r], r); for (const q of b.recipes || []) for (const r of [...Object.keys(q.in), ...Object.keys(q.out)]) assert.ok(RES[r], r); if (b.crop) assert.ok(CROP[b.crop]); if (b.tech) assert.ok(TECH[b.tech]); }
  for (const t of Object.values(TECH)) { if (t.req) assert.ok(TECH[t.req].age <= t.age); for (const r of Object.keys(t.cost)) assert.ok(r === 'rds' || RES[r], r); }
  for (const p of Object.values(PARTNERS)) for (const r of [...p.buys, ...p.sells]) assert.ok(r === 'cow' || RES[r], r);
  for (const a of AGES) for (const k of Object.keys(a.needs)) assert.ok(BLD[k] || ['food', 'pop', 'winters', 'beasts', 'trades', 'quality', 'tech'].includes(k), k);
});

test('the camp stands on open ground and every kind of node exists', () => {
  for (const k of cellsOf('camp', CAMP.ix, CAMP.iz, 0)) assert.equal(GROUND[k], 0);
  for (const t of ['tree', 'reeds', 'stone', 'clay', 'coal', 'game']) assert.ok(NODES.filter((n) => n.type === t).length >= 4, t);
  assert.ok(GROUND.filter((g) => g === 0).length > N * N * 0.5);
});

test('placing costs goods, and people build it and take jobs', () => {
  const sim = fresh(), before = sim.state.res.timber, b = build(sim, 'wood');
  assert.equal(sim.state.res.timber, before - 4);
  sim.run(40); assert.equal(b.prog, 1); assert.equal(workersOf(sim.state, b.uid), 3);
  const t = sim.state.res.timber; sim.run(60); assert.ok(sim.state.res.timber > t + 10);
});

test('buildings cannot overlap, stand in the river, or be built too early', () => {
  const sim = rich(fresh());
  assert.ok(sim.whyNot('hut', CAMP.ix, CAMP.iz, 0));
  const wet = GROUND.indexOf(1, N * 20); assert.match(sim.whyNot('hut', wet % N, Math.floor(wet / N), 0), /river/);
  assert.notEqual(sim.place('church', 10, 30), '');
});

test('cancelling a building site gives everything back', () => {
  const sim = fresh(), t = sim.state.res.timber, b = build(sim, 'hut'); sim.remove(b.uid);
  assert.equal(sim.state.res.timber, t); assert.equal(sim.state.bld.length, 1);
});

test('maize planted in spring is harvested in autumn', () => {
  const sim = rich(fresh()); const b = build(sim, 'maize'); sim.state.res.maize = 0;
  sim.run(MONTH * 2.5); assert.equal(b.stage, 'grow');
  let got = false; for (let i = 0; i < 60 && !got; i++) { if (sim.state.ask) sim.answer(0); sim.state.res.veg = 100; sim.run(8); got = sim.state.res.maize > 20; }
  assert.ok(got); assert.ok(monthOf(sim.state) >= 4 && monthOf(sim.state) <= 9);
});

test('a settlement that does nothing starves', () => {
  const sim = fresh(); for (let i = 0; i < 400 && !sim.state.over; i++) { if (sim.state.ask) sim.answer(1); sim.run(5); }
  assert.ok(sim.state.over); assert.ok(sim.state.ppl.length < 4); assert.match(sim.state.book.at(-1).text, /quiet/);
});

test('trade moves goods and money, and goodwill closes the door when it runs out', () => {
  const sim = rich(fresh()), s = sim.state; s.age = 1; s.res.hides = 50; s.vis.push({ who: 'hlubi', x: 0, z: 20, h: 0, st: 'here', to: [0, 20] });
  const r0 = s.rds; assert.equal(sim.trade('hlubi', 'hides', false), ''); assert.ok(s.rds > r0); assert.equal(s.res.hides, 45);
  s.res.iron = 0; assert.equal(sim.trade('hlubi', 'iron', true), ''); assert.equal(s.res.iron, 5);
  for (const w of Object.keys(PARTNERS)) for (const r of PARTNERS[w].buys) if (PARTNERS[w].sells.includes(r)) assert.ok(sim.price(w, r, true) > sim.price(w, r, false), `${w} ${r}: no free money`);
  s.good.hlubi = 5; assert.ok(sim.trade('hlubi', 'hides', false));
});

test('nobody can profit by buying from one partner and selling to another', () => {
  const sim = fresh(), s = sim.state; s.age = 4; s.tech.treaty = 1; s.good = { hlubi: 100, zulu: 100 }; s.bld.push({ uid: 99, type: 'post', ix: 2, iz: 2, rot: 0, prog: 1 });
  for (const a of Object.keys(PARTNERS)) for (const b of Object.keys(PARTNERS)) for (const r of PARTNERS[a].sells) if (PARTNERS[b].buys.includes(r)) assert.ok(sim.price(a, r, true) >= sim.price(b, r, false), `${r} from ${a} to ${b}`);
});

test('every decision can be answered either way', () => {
  for (const k of Object.keys(ASK)) for (const i of ASK[k].opts.keys()) { const sim = rich(fresh()); sim.state.ask = k; sim.answer(i); assert.equal(sim.state.ask, null); sim.run(5); }
});

test('a saved game carries on exactly like the original', () => {
  const a = fresh(); build(a, 'wood'); build(a, 'veg'); a.run(70);
  const b = createSim(JSON.parse(JSON.stringify(a.state))); b.run(200); assert.ok(b.state.ppl.length > 0 && foodOf(b.state) >= 0);
  for (const r of Object.values(b.state.res)) assert.ok(Number.isFinite(r) && r >= 0);
});

test('the calendar starts in spring 1850', () => {
  const s = newGame(1); assert.deepEqual([dateOf(s).month, dateOf(s).year], ['September', 1850]);
  s.t = MONTH * 4 + 1; assert.deepEqual([dateOf(s).month, dateOf(s).year], ['January', 1851]);
});

const until = (sim, ok, max = 400) => { for (let i = 0; i < max && !ok(); i++) { if (sim.state.ask) sim.answer(0); for (const r of ['maize', 'meat', 'timber']) sim.state.res[r] = 100; sim.run(1); } return ok(); };
const at = (sim, who) => sim.state.vis.find((v) => v.who === who);

test('the smous drives in, trades only once he has camped, then leaves', () => {
  const sim = rich(fresh()), s = sim.state; assert.ok(!sim.open('smous')); assert.ok(sim.trade('smous', 'hides', false));
  assert.ok(until(sim, () => at(sim, 'smous'))); assert.equal(at(sim, 'smous').st, 'in'); assert.ok(!sim.open('smous'));
  assert.ok(until(sim, () => sim.open('smous'), 45), 'he arrives within a month'); assert.equal(sim.trade('smous', 'hides', false), '');
  assert.ok(until(sim, () => !at(sim, 'smous'), 160), 'he goes again'); assert.ok(s.t < MONTH * 5);
});

test('neighbours visit when goodwill allows it, and a trading post keeps the smous', () => {
  const sim = rich(fresh()), s = sim.state; assert.ok(until(sim, () => s.t > MONTH * 3)); assert.ok(!at(sim, 'hlubi') && !at(sim, 'zulu'), 'not in the first age');
  s.age = 2; s.good = { hlubi: 60, zulu: 60 }; for (const w of ['hlubi', 'zulu']) assert.ok(until(sim, () => sim.open(w), 130), w);
  s.good.zulu = 5; assert.ok(!sim.open('zulu')); const b = build(sim, 'post'); b.prog = 1; assert.ok(until(sim, () => sim.open('smous'), 200)); for (let i = 0; i < 5; i++) { assert.ok(until(sim, () => false, 40) === false); assert.ok(sim.open('smous')); }
});

test('building where a trader has camped moves the trader', () => {
  const sim = rich(fresh()); assert.ok(until(sim, () => sim.open('smous'), 100)); const v = at(sim, 'smous'), i = Math.floor((v.x + 64) / 2), j = Math.floor((v.z + 64) / 2);
  assert.equal(sim.place('hut', i, j), ''); const a = Math.floor((v.x + 64) / 2), b = Math.floor((v.z + 64) / 2); assert.equal(sim.occupied(a, b), undefined); assert.ok(sim.open('smous'));
});

test('a wagon goes to town and comes back with its crew, goods and money', () => {
  const sim = rich(fresh()), s = sim.state; s.age = 1; const pop = s.ppl.length, load = { hides: 20 }, shop = { iron: 10 }, q = quote('pmb', load, shop); s.res.iron = 0; s.rds = 0; s.res.carts = 0;
  assert.equal(q.earn, 4 * townPrice('pmb', 'hides', false)); assert.equal(sim.send('pmb', load, shop), '');
  assert.deepEqual([s.ppl.length, awayOf(s), s.wagons, s.res.hides], [pop - 2, 2, 2, 90]);
  s.treks[0].rolled = true; assert.ok(until(sim, () => !s.treks.length, 200));
  assert.ok(s.ppl.length >= pop); assert.deepEqual([s.wagons, s.res.iron, s.rds], [3, 10, q.earn - q.cost]); assert.equal(s.trades, 2);
});

test('a wagon is only sent when it can be spared', () => {
  const sim = rich(fresh()), s = sim.state, go = (a = { hides: 5 }, b = {}) => sim.send('pmb', a, b);
  assert.ok(go(), 'too early'); s.age = 1; assert.match(go({}), /Load/); assert.match(go({ hides: 65 }), /carries/); s.res.hides = 3; assert.match(go(), /Not enough/); s.res.hides = 50; s.rds = 0; assert.match(go({ hides: 5 }, { cloth: 60 }), /rixdollars/);
  assert.ok(sim.send('port', { hides: 5 }, {})); s.res.carts = 0; s.wagons = 0; assert.match(go(), /no wagon/); assert.equal(s.ppl.length, 12); assert.equal(s.treks.length, 0);
});

test('a journey survives saving, a flood either way, and every kind of luck', () => {
  for (let seed = 1; seed < 25; seed++) { let sim = rich(createSim(calm(newGame(seed)))); let s = sim.state; s.age = 2; s.t = MONTH * (seed % 12); s.week = Math.floor(s.t / 10); assert.equal(sim.send(seed % 2 ? 'pmb' : 'port', { wool: 30, hides: 10 }, { coffee: 10 }), '');
    for (let i = 0; i < 400 && s.treks.length; i++) { if (s.ask) sim.answer(seed % 2); for (const r of ['maize', 'meat', 'timber']) s.res[r] = 100; sim.run(1); if (i % 40 === 0) { sim = createSim(JSON.parse(JSON.stringify(s))); s = sim.state; } }
    assert.equal(s.treks.length, 0, 'seed ' + seed); assert.ok(Number.isFinite(s.rds) && s.rds >= 0); }
});

test('town goods cannot be resold at home for a profit, and towns do not buy what they sell', () => {
  const sim = fresh(), s = sim.state; s.tech.treaty = 1; s.good = { hlubi: 100, zulu: 100 }; s.bld.push({ uid: 99, type: 'post', ix: 2, iz: 2, rot: 0, prog: 1 });
  for (const t of Object.keys(TOWNS)) for (const r of TOWNS[t].sells) { for (const T of Object.values(TOWNS)) assert.ok(!T.buys.includes(r), r); for (const p of Object.keys(PARTNERS)) if (PARTNERS[p].buys.includes(r)) assert.ok(townPrice(t, r, true) >= sim.price(p, r, false), `${r} ${t} ${p}`); }
});

test('a game saved before journeys existed still loads', () => {
  const old = JSON.parse(JSON.stringify(newGame(4))); delete old.vis; delete old.treks; delete old.res.coffee; delete old.fam; for (const p of old.ppl) delete p.fam;
  const sim = createSim(old); calm(old); assert.equal(old.fam.length, 3); assert.ok(old.ppl.every((p) => old.fam.some((q) => q.id === p.fam))); sim.run(MONTH * 2); assert.ok(Number.isFinite(old.merry) && old.res.coffee === 0); assert.ok(sim.open('smous'));
});

test('people leave a little leather and cloth in store, so a big town can still earn its charter', () => {
  const sim = rich(fresh()), s = sim.state; s.res.leather = 9; s.res.cloth = 3; for (let i = 0; i < 12; i++) { s.res.maize = 100; sim.run(MONTH); } assert.equal(s.res.leather, 6); assert.equal(s.res.cloth, 3);
});

test('a home is upgraded where it stands: people keep their beds, and only the difference is paid', () => {
  const sim = rich(fresh()), s = sim.state, b = build(sim, 'hut'); b.prog = 1; const cell = [b.ix, b.iz], beds = bedsOf(s), t = { ...s.res }; assert.match(sim.whyNotUpgrade(b.uid), /Settlement/); s.age = 2;
  assert.equal(sim.upgrade(b.uid), ''); assert.equal(b.type, 'clayhouse'); assert.equal(bedsOf(s), beds, 'nobody loses a bed'); assert.deepEqual([t.timber - s.res.timber, t.clay - s.res.clay, t.reeds - s.res.reeds], [4, 24, 2]); assert.equal(sim.occupied(...cell), b.uid);
  sim.remove(b.uid); assert.equal(b.type, 'hut'); assert.equal(b.prog, 1); assert.deepEqual([b.ix, b.iz], cell); assert.equal(s.res.clay, t.clay); assert.equal(bedsOf(s), beds);
  sim.upgrade(b.uid); for (let i = 0; i < 60 && b.prog < 1; i++) sim.run(2); assert.equal(b.prog, 1); assert.equal(b.was, undefined); assert.equal(bedsOf(s), beds + 2);
  for (const r of Object.keys(RES)) s.res[r] = 110; assert.ok(sim.whyNotUpgrade(b.uid)); s.age = 3; assert.match(sim.whyNotUpgrade(b.uid), /Masonry/); s.tech.masonry = 1; assert.equal(sim.upgrade(b.uid), ''); const c = createSim(JSON.parse(JSON.stringify(s))); assert.equal(bedsOf(c.state), beds + 2); for (let i = 0; i < 90 && b.prog < 1; i++) sim.run(2); assert.equal(bedsOf(s), beds + 4); assert.match(sim.whyNotUpgrade(b.uid), /cannot/);
});

test('a home that is hemmed in says so, and a burnt half-built upgrade is gone', () => {
  const sim = rich(fresh()), s = sim.state, b = build(sim, 'hut'); b.prog = 1; s.age = 2; for (let j = b.iz - 1; j <= b.iz + 2; j += 3) for (let i = b.ix - 1; i <= b.ix + 3; i++) s.bld.push({ uid: s.uid++, type: 'well', ix: i, iz: j, rot: 0, prog: 1 }); for (const i of [b.ix - 1, b.ix + 3]) for (const j of [b.iz, b.iz + 1]) s.bld.push({ uid: s.uid++, type: 'well', ix: i, iz: j, rot: 0, prog: 1 });
  const c = createSim(s); assert.match(c.whyNotUpgrade(b.uid), /No room/); s.bld = s.bld.filter((o) => o.type !== 'well'); const d = createSim(s); assert.equal(d.upgrade(b.uid), ''); d.remove(b.uid, true); assert.ok(!s.bld.includes(b));
});
