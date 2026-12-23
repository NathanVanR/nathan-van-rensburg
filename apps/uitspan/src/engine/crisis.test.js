import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, newGame, askOf, freeHands, popOf, cellsOf, qualityParts } from './sim.js';
import { BLD, RES, MONTH } from './data.js';
import { SKILL, TEMPER, STORY, famOf, fullName, membersOf, whyUnhappy } from './folk.js';
import { chapters, storyText, mark } from './chronicle.js';
import { findSpot } from './bot.js';
import { BREAK_JOB, breakers } from './firebreak.js';
import { N, GROUND, riverX, cellAt, X0, CS, CAMP } from './map.js';

const setup = (seed = 3, age = 1, types = ['maize', 'cattle', 'hut', 'store']) => {
  const sim = createSim(Object.assign(newGame(seed), { nextStory: 1e9, nextCrisis: 1e9, age })), s = sim.state;
  for (const r of Object.keys(RES)) s.res[r] = 100; s.rds = 100;
  for (const t of types) { const p = findSpot(sim, t); assert.equal(sim.place(t, p[0], p[1]), ''); const b = s.bld.at(-1); b.prog = 1; if (BLD[t].kind === 'herd') b.n = 10; if (BLD[t].kind === 'field') Object.assign(b, { stage: 'grow', p: 0.6, dmg: 0, left: 0 }); }
  return sim;
};
const through = (sim, each = () => {}, max = 200) => { let i = 0; for (; i < max && sim.state.crisis; i++) { each(); sim.run(1); } assert.ok(i < max, 'it ends'); };
const everyone = (sim) => sim.danger.call(99);
const get = (sim, t) => sim.state.bld.find((b) => b.type === t);

test('every danger starts, ends, frees people, and is written down, helped or not', () => {
  for (const k of ['fire', 'locusts', 'lions', 'flood']) for (const help of [true, false]) {
    const sim = setup(), s = sim.state; const z = 10, [i, j] = cellAt(riverX(z) - 13, z); assert.equal(sim.place('hut', i, j), ''); s.bld.at(-1).prog = 1; sim.danger.start(k); assert.equal(s.crisis.st, 'warn');
    through(sim, () => { if (help && !sim.danger.called()) everyone(sim); });
    assert.ok(s.ppl.every((p) => !p.call && !p.deed), k); assert.ok(chapters(s).at(-1).list.length > 1, k); assert.equal(s.done.k, k);
    for (const n of Object.values(s.res)) assert.ok(Number.isFinite(n) && n >= 0);
  }
});

test('acting in a danger is much better than ignoring it', () => {
  const cost = { fire: (s) => 6 - s.bld.length - s.wagons, locusts: (s) => s.bld.find((b) => b.type === 'maize')?.dmg ?? 1, lions: (s) => -(s.bld.find((b) => b.type === 'cattle')?.n ?? 0) };
  for (const k of Object.keys(cost)) { let acted = 0, ignored = 0; for (let seed = 1; seed <= 6; seed++) for (const help of [true, false]) { const sim = setup(seed); sim.danger.start(k); through(sim, () => { if (help) everyone(sim); }); if (help) acted += cost[k](sim.state); else ignored += cost[k](sim.state); } assert.ok(acted < ignored, `${k}: ${acted} against ${ignored}`); }
});

test('banked earth saves a building from a flood, and a rally point sends people there', () => {
  const run = (help) => { const sim = setup(3, 1, []), s = sim.state, z = 10, [i, j] = cellAt(riverX(z) - 13, z); assert.equal(sim.place('hut', i, j), ''); const b = s.bld.at(-1); b.prog = 1; assert.equal(sim.place('hut', i, j + 4), ''); s.bld.at(-1).prog = 1; if (!help) for (const f of s.fam) f.hap = 5; sim.danger.start('flood'); if (help) { everyone(sim); sim.danger.rally(X0 + (i + 1) * CS, X0 + (j + 1) * CS); sim.run(20); assert.ok(s.crisis.wall[b.uid] > 0.3); } through(sim); return s.bld.includes(b); };
  assert.equal(run(true), true); assert.equal(run(false), false);
});

test('people called away stop working, and unhappy families do not come', () => {
  const sim = setup(), s = sim.state, sad = s.fam[0]; sad.hap = 10; sim.danger.start('lions'); const n = everyone(sim);
  assert.equal(n, s.ppl.length - membersOf(s, sad.id).length); assert.equal(sim.danger.refusing(), 4); assert.ok(s.ppl.every((p) => !p.call || p.fam !== sad.id)); assert.ok(freeHands(s) <= 4);
  sim.danger.release(3); assert.equal(sim.danger.called(), n - 3);
});

test('neighbours come to help when goodwill is high, and go home again', () => {
  const sim = setup(), s = sim.state; s.good.hlubi = 90; sim.danger.start('fire'); sim.run(36); assert.equal(s.help.length, 5); through(sim); assert.match(s.book.at(-1).text, /Hlubi neighbours/); sim.run(80); assert.equal(s.help.length, 0);
});

test('a danger can be saved and loaded half way through', () => {
  for (const k of ['fire', 'locusts', 'lions']) { const a = setup(); a.danger.start(k); a.danger.call(6); a.run(35); const b = createSim(JSON.parse(JSON.stringify(a.state))); through(b); assert.ok(b.state.ppl.length > 4); }
});

test('the extra choice for each danger does what it says', () => {
  let sim = setup(), s = sim.state; sim.danger.start('locusts'); assert.ok(sim.danger.doSpecial()); assert.equal(get(sim, 'maize').stage, 'ripe'); assert.ok(get(sim, 'maize').left > 5); assert.equal(sim.danger.doSpecial(), false);
  sim = setup(); s = sim.state; sim.danger.start('lions'); const t = s.res.timber; assert.ok(sim.danger.doSpecial()); assert.equal(s.res.timber, t - 12);
});

test('families: every person has one, skills speed up work, promises are kept or broken', () => {
  const sim = setup(), s = sim.state; assert.equal(s.fam.length, 3); for (const p of s.ppl) assert.ok(famOf(s, p.fam) && fullName(s, p).includes(' ')); for (const f of s.fam) assert.ok(SKILL[f.skill] && TEMPER[f.tmp]);
  const f = s.fam[0], h0 = f.hap; f.want = { k: 'give', r: 'meat', n: 14, why: 'x', by: 1e9 }; assert.equal(sim.folk.give(f.id), ''); assert.ok(f.hap > h0); assert.equal(s.res.meat, 86); assert.ok(sim.folk.give(f.id));
  f.want = { k: 'build', type: 'well', base: 0, by: 1e9 }; const p = findSpot(sim, 'well'); sim.place('well', ...p); s.bld.at(-1).prog = 1; sim.folk.check(); assert.equal(f.want, null); assert.equal(f.kept, 2);
  const h1 = f.hap; f.want = { k: 'give', r: 'meat', n: 14, why: 'x', by: s.t - 1 }; sim.folk.check(); assert.ok(f.hap < h1); assert.equal(f.broke, 1);
});

test('a family that is unhappy enough leaves together', () => {
  const sim = setup(), s = sim.state, f = s.fam[1], n = membersOf(s, f.id).length, pop = popOf(s); f.hap = 5; s.askD = { a: f.id }; s.ask = 'leaving'; assert.match(askOf(s).title, new RegExp(f.nm)); sim.answer(1);
  assert.equal(popOf(s), pop - n); assert.ok(!s.fam.includes(f)); assert.match(s.book.at(-1).text, /left the valley/);
});

test('choices come back later, and one you cannot pay for cannot be picked', () => {
  for (const k of Object.keys(STORY)) STORY[k].opts.forEach((o, i) => { const sim = setup(5), s = sim.state; s.ask = k; s.askD = sim.folk.cast(k); assert.ok(s.askD, k); const q = askOf(s); assert.ok(!/undefined|Somebody|a family/.test(q.title + q.text + q.opts.map((a) => a.t).join()), k); sim.answer(i); assert.equal(s.ask, null); for (const l of s.later) l.at = s.t; sim.run(MONTH * 1.2); assert.ok(s.ppl.every((p) => famOf(s, p.fam))); assert.ok(!/undefined|Somebody/.test(storyText(s)), storyText(s)); });
  const sim = setup(), s = sim.state; for (const r of Object.keys(RES)) s.res[r] = 0; s.ask = 'wedding'; s.askD = sim.folk.cast('wedding'); sim.answer(0); assert.equal(s.ask, 'wedding'); assert.equal(askOf(s).opts[0].ok, false); assert.ok(askOf(s).opts[1].ok);
  for (const k of Object.keys(STORY)) assert.ok(STORY[k].opts.some((o) => !o.food && !o.rds), k + ' always has a way out');
});

test('the chronicle names each year after its biggest event, and keeps its size', () => {
  const s = newGame(2); assert.equal(chapters(s)[0].title, 'The year of the wagons'); mark(s, '🔥', 'Fire.', 'The year of the fire', 5); assert.equal(chapters(s)[0].title, 'The year of the fire'); assert.match(storyText(s), /1850: The year of the fire/);
  for (let i = 0; i < 400; i++) mark(s, 'x', 'small'); assert.ok(s.book.length <= 260); assert.equal(chapters(s)[0].title, 'The year of the fire');
});

test('the firebreak is a standing job: cut in advance, grown over in the rains, and it keeps fire out', () => {
  const sim = setup(3, 1, ['hut', 'store']), s = sim.state; assert.equal(sim.firebreak.share(), 0); for (let i = 0; i < 4; i++) assert.ok(sim.assign(BREAK_JOB, 1)); assert.equal(breakers(s), 4); sim.run(MONTH * 0.9);
  const part = sim.firebreak.share(); assert.ok(part > 0.2, 'after a month: ' + part); sim.run(MONTH * 4); assert.ok(sim.firebreak.share() > 0.9); const n = s.brk.cut.length; const b = createSim(JSON.parse(JSON.stringify(s))); assert.equal(b.state.brk.cut.length, n); assert.equal(b.firebreak.share(), sim.firebreak.share());
  while (breakers(s)) sim.assign(BREAK_JOB, -1); for (let m = 1; m <= 6; m++) sim.firebreak.month(m); assert.ok(sim.firebreak.share() < 0.7, 'it grows back');
});

test('nothing walks through a finished ring: every way in from the edge crosses cut or bare ground', () => {
  for (const seed of [1, 2, 3]) { const sim = setup(seed, 2, ['hut', 'store', 'maize', 'cattle', 'clayhouse', 'wood']), s = sim.state; sim.firebreak.finish(); const seen = new Set(), q = [N + 1]; seen.add(N + 1);
    while (q.length) { const k = q.pop(), i = k % N, j = Math.floor(k / N); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b, c = y * N + x; if (x < 0 || y < 0 || x >= N || y >= N || seen.has(c) || sim.firebreak.has(c) || GROUND[c] !== 0) continue; seen.add(c); q.push(c); } }
    for (const b of s.bld) if (BLD[b.type].cat !== 'gather' || BLD[b.type].store) for (const k of cellsOf(b.type, b.ix, b.iz, b.rot)) assert.ok(!seen.has(k), b.type); }
});

test('a family warns months before it leaves, and food, a feast or a kept promise wins it back', () => {
  const sim = setup(), s = sim.state, f = s.fam[0]; sim.run(30); f.hap = 10; s.nextStory = 0; sim.folk.month(1); assert.ok(f.warn !== undefined); assert.notEqual(s.ask, 'leaving'); s.ask = null; assert.ok(whyUnhappy(s, f, qualityParts(s)).every((t) => typeof t === 'string'));
  assert.ok(sim.folk.parcel(f.id)); assert.equal(sim.folk.parcel(f.id), false, 'not twice at once'); assert.ok(sim.folk.feast()); assert.equal(sim.folk.feast(), false); sim.folk.month(2); assert.equal(f.warn, undefined);
  f.hap = 5; f.warn = s.t - MONTH * 4; s.ask = null; sim.folk.month(3); assert.equal(s.ask, 'leaving'); assert.equal(s.askD.a, f.id);
});
