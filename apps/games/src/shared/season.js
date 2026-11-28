import { useSyncExternalStore } from 'react';

/* Christmas mode: on by default in December, off otherwise. The toggle on the hub overrides either way
   and the choice is remembered. */
const KEY = 'games.xmas';
export const isDecember = (d = new Date()) => d.getMonth() === 11;

const read = () => { try { const v = localStorage.getItem(KEY); return v === 'on' ? true : v === 'off' ? false : null; } catch { return null; } };
let override = read();
const subs = new Set();

export const christmasOn = () => (override === null ? isDecember() : override);

function apply() {
  if (typeof document === 'undefined') return;
  const on = christmasOn();
  document.documentElement.toggleAttribute('data-xmas', on);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', on ? '#1b0d12' : '#24170f');
}

export function setChristmas(on) {
  override = !!on;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  apply();
  subs.forEach(f => f());
}

apply();

export const useChristmas = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, christmasOn, () => false);
