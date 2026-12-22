import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSite, ENTRANCE } from './map.js';
import { newGame, place, occupiedSet, centreOf } from './game.js';
import { createNav, createRoutine, newWalker } from './walkers.js';
import { mulberry32 } from './map.js';

test('guests walk smoothly through a busy layout and never enter anything', () => {
  const site = makeSite(), rng = mulberry32(3);
  let g = newGame('dream');
  const types = ['tree_m', 'boerie', 'coffee', 'craft', 'bull', 'stage', 'santa', 'toilets', 'chalet'];
  for (let j = 0; j < site.nz && g.items.length < 24; j += 5) for (let i = 0; i < site.nx && g.items.length < 24; i += 7) {
    const t = place(site, g, types[g.items.length % types.length], i, j, 0);
    if (t.ok) g = t.state;
  }
  assert.equal(g.items.length, 24);
  const occ = occupiedSet(site, g);
  const walk = Uint8Array.from(site.ground, (v, k) => ((v === 1 || (v === 3 && site.slope[k] < 0.8)) && !occ.has(k) ? 1 : 0));
  const nav = createNav({ walk, nx: site.nx, nz: site.nz, x0: site.x0, z0: site.z0, cs: site.cs });
  const pois = g.items.map((it) => { const [x, z] = centreOf(site, it.type, it.ix, it.iz, it.rot); return { x, z: z + 8, w: 1, dwell: [2, 5], face: [x, z] }; });
  const routine = createRoutine(nav, pois, { x: ENTRANCE.pos[0] + 2, z: ENTRANCE.pos[1] - 6, w: 0, dwell: [0, 0] }, rng);
  const guests = Array.from({ length: 40 }, () => newWalker(rng)), dt = 1 / 30;
  let walked = 0;
  for (let t = 0; t < 30 * 90; t++) for (const q of guests) {
    const x = q.x, z = q.z, before = q.state;
    routine.step(q, dt);
    if (before !== 'walk') continue; // arriving through the gate is not a step
    const d = Math.hypot(q.x - x, q.z - z);
    assert.ok(d <= q.sp * dt + 1e-6, `jumped ${d} m`);
    assert.ok(nav.free(q.x, q.z), `walked into something at ${q.x}, ${q.z}`);
    walked += d;
  }
  assert.ok(walked / guests.length > 40, `only walked ${walked / guests.length} m each`);
});
