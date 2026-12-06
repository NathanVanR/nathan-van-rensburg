import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countWords, pixelsPerSecond, formatTime, clamp } from './engine.js';

test('counts words across lines', () => {
  assert.equal(countWords('  one two\n\nthree  '), 3);
  assert.equal(countWords('   '), 0);
});

test('scrolls the whole script in its speaking time', () => {
  // 280 words at 140 wpm is 2 minutes: 1200 px in 120 s.
  assert.equal(pixelsPerSecond(1200, 280, 140), 10);
  assert.equal(pixelsPerSecond(1200, 0, 140), 0);
  assert.equal(pixelsPerSecond(0, 280, 140), 0);
});

test('formats and clamps', () => {
  assert.equal(formatTime(125), '2:05');
  assert.equal(clamp(400, 60, 300), 300);
});
