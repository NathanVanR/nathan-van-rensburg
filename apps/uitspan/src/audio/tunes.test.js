import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNES, bars, chord, score, choose } from './tunes.js';
import { MONTH } from '../engine/data.js';

test('every bar is full, and has a chord', () => {
  for (const [k, T] of Object.entries(TUNES)) { const b = bars(T); assert.equal(b.length, T.chords.split(' ').length, k); b.forEach((bar, i) => assert.equal(bar.reduce((n, q) => n + q.d, 0), T.beats, `${k} bar ${i + 1}`)); }
});
test('the tune starts each bar on a note of its chord', () => {
  for (const [k, T] of Object.entries(TUNES)) { const c = T.chords.split(' ').map(chord); bars(T).forEach((bar, i) => { if (bar[0].m !== null) assert.ok(c[i].notes.includes(bar[0].m % 12), `${k} bar ${i + 1}`); }); }
});
test('scores are in order and within reach of the instruments', () => {
  for (const k of Object.keys(TUNES)) { const s = score(k); let t = 0; for (const e of s.notes) { assert.ok(e.t >= t && e.d > 0 && e.m >= 38 && e.m <= 84 && e.t < s.length, k); t = e.t; } assert.ok(s.notes.some((e) => e.voice === 'concertina')); assert.ok(s.length > 30 && s.length < 150); }
});
test('the season and the town decide what is played, and nothing repeats at once', () => {
  assert.equal(choose({ t: 0, age: 0 }, null), 'uitspan');
  for (let m = 0; m < 12; m++) for (let r = 0; r < 1; r += 0.09) for (const age of [0, 3]) for (const last of Object.keys(TUNES)) { const k = choose({ t: m * MONTH, age }, last, () => r); assert.ok(TUNES[k].when.includes(m >= 9 ? 'cold' : 'warm')); assert.notEqual(k, last); assert.ok(age || k !== 'vastrap'); }
});
