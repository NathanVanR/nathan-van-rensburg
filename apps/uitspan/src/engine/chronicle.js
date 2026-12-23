// The town's memory. Every important thing that happens is written down once and kept for good.
// An entry with a `year` can give its year a name: the heaviest one wins ("The year of the fire").
import { MONTH, MONTHS, START_YEAR, AGES } from './data.js';

const MOST = 260;
export const yearAt = (t) => START_YEAR + Math.floor((Math.floor(t / MONTH) + 8) / 12);
export function mark(s, em, text, year = '', w = 1) {
  s.book.push({ t: s.t, em, text, ...(year ? { year, w } : {}) });
  if (s.book.length > MOST) { const i = s.book.findIndex((e) => !e.year); s.book.splice(i < 0 ? 0 : i, 1); }
}
// Years, oldest first, each with a title and its entries.
export function chapters(s) {
  const out = [];
  for (const e of s.book) { const y = yearAt(e.t); if (out.at(-1)?.y !== y) out.push({ y, title: '', w: 0, list: [] }); const c = out.at(-1); c.list.push({ ...e, month: MONTHS[Math.floor(e.t / MONTH) % 12] }); if (e.year && e.w > c.w) { c.title = e.year; c.w = e.w; } }
  for (const c of out) c.title ||= 'A quiet year';
  return out;
}
export const storyText = (s) => [`Uitspan: the story of a ${AGES[s.age].name.toLowerCase()}`, ...chapters(s).map((c) => `\n${c.y}: ${c.title}\n` + c.list.map((e) => `${e.month}. ${e.text}`).join('\n'))].join('\n');
