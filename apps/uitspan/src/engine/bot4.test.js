// One playthrough per file, so node --test runs them side by side.
import test from 'node:test';
import { winsWith } from './bot.check.js';
test('a sensible player builds a town (seed 4)', () => winsWith(4));
