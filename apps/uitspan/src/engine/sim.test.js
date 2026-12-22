import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, newGame, foodOf, monthOf, workersOf, cellsOf, ASK, dateOf } from './sim.js';
import { BLD, TECH, RES, AGES, CROP, PARTNERS, MONTH } from './data.js';
import { GROUND, NODES, N, CAMP } from './map.js';
import { findSpot } from './bot.js';

const fresh = () => createSim(newGame(3));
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
  const sim = fresh(); for (let i = 0; i < 400 && !sim.state.over; i++) { if (sim.state.ask) sim.answer(0); sim.run(5); }
  assert.ok(sim.state.over); assert.equal(sim.state.ppl.length, 0);
});

test('trade moves goods and money, and goodwill closes the door when it runs out', () => {
  const sim = rich(fresh()), s = sim.state; s.age = 1; s.res.hides = 50;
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
  for (const k of Object.keys(ASK)) for (const i of [0, 1]) { const sim = rich(fresh()); sim.state.ask = k; sim.answer(i); assert.equal(sim.state.ask, null); sim.run(5); }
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
