import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDARY, BUILDINGS, ENTRANCE, LAWN, CAR_LEVELS, pointInPoly, makeSite, w, SCALE } from './map.js';

const site = makeSite();
const centroid = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

test('the entrance and the lawn are inside the property', () => {
  assert.ok(pointInPoly(ENTRANCE.pos[0], ENTRANCE.pos[1], BOUNDARY));
  const [x, z] = centroid(LAWN);
  assert.ok(pointInPoly(x, z, BOUNDARY));
});

test('the property is a believable size', () => {
  const xs = BOUNDARY.map((p) => p[0]), zs = BOUNDARY.map((p) => p[1]);
  const width = Math.max(...xs) - Math.min(...xs), depth = Math.max(...zs) - Math.min(...zs);
  assert.ok(width > 300 * SCALE && width < 420 * SCALE, `width ${width}`);
  assert.ok(depth > 240 * SCALE && depth < 340 * SCALE, `depth ${depth}`);
});

test('the lawn is flat and the car park levels step up from it', () => {
  const [lx, lz] = centroid(LAWN);
  const lawn = site.terrain.heightAt(lx, lz);
  const levels = CAR_LEVELS.map((p) => site.terrain.heightAt(...centroid(p)));
  assert.ok(Math.abs(lawn) < 0.6);
  assert.ok(levels[0] > levels[1] && levels[1] > levels[2], `levels ${levels}`);
  assert.ok(levels[2] - lawn > 1.2, 'the bank should be a real step');
});

test('buildings, the bank and the outside are not buildable; the lawn is', () => {
  const [bx, bz] = centroid(BUILDINGS[0].poly);
  const at = (x, z) => { const [i, j] = site.cellAt(x, z); return site.ground[j * site.nx + i]; };
  assert.equal(at(bx, bz), 2);
  assert.equal(at(...w(900, 100)), 0);
  assert.equal(at(...w(420, 560)), 1);
  const bank = site.ground.reduce((n, g) => n + (g === 3 ? 1 : 0), 0);
  assert.ok(bank > 20 * SCALE * SCALE, `bank cells ${bank}`);
});

test('there are plenty of trees and none inside a building', () => {
  assert.ok(site.trees.length > 250 * SCALE * SCALE);
  for (const t of site.trees) for (const b of BUILDINGS) assert.ok(!pointInPoly(t.x, t.z, b.poly));
});
