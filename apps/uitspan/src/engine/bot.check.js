import assert from 'node:assert/strict';
import { play, brief } from './bot.js';
import { MAX_PEOPLE } from './sim.js';

export function winsWith(seed) {
  const { s, ages } = play(seed, 14);
  assert.ok(s.won, 'won: ' + brief(s) + ' ages ' + ages);
  assert.ok(ages.at(-1) >= 24, 'it takes at least two years: ' + ages);
  assert.ok(s.ppl.length <= MAX_PEOPLE);
  for (const [r, n] of Object.entries(s.res)) assert.ok(Number.isFinite(n) && n >= 0, r);
}
