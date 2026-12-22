import { MONTH } from '../engine/data.js';

// Original tunes, written as text. One bar per group between |, each note as Name+octave:beats. r is a rest.
// chords: one per bar. feel: how the guitar accompanies. No DOM and no audio here, so the notes can be tested.
export const TUNES = {
  uitspan: { bpm: 96, beats: 3, feel: 'waltz', when: ['warm'],
    chords: 'G G C G G Em D D G G C G C D G G',
    lead: 'D5:2 B4:1 | G4:1 B4:1 D5:1 | E5:2 G5:1 | D5:3 | B4:1 D5:1 B4:1 | G4:2 B4:1 | A4:2 F#4:1 | A4:3 | D5:2 B4:1 | G4:1 B4:1 D5:1 | E5:2 G5:1 | D5:3 | E5:1 D5:1 C5:1 | A4:1 B4:1 F#4:1 | G4:3 | r:3' },
  ossewa: { bpm: 80, beats: 4, feel: 'walk', when: ['warm', 'cold'],
    chords: 'D G D A D G A D Bm G D A D G A D',
    lead: 'F#4:1 A4:1 D5:2 | B4:1 D5:1 B4:2 | A4:1.5 F#4:0.5 D4:2 | E4:3 r:1 | F#4:1 A4:1 D5:2 | D5:1 E5:1 B4:2 | A4:1 C#5:1 E5:1 C#5:1 | D5:4 | F#5:1.5 E5:0.5 D5:1 B4:1 | D5:2 B4:2 | A4:1 D5:1 F#5:2 | E5:3 r:1 | F#5:1 D5:1 A4:2 | B4:1 G4:1 B4:2 | A4:1 C#5:1 E5:1 C#5:1 | D5:4' },
  vastrap: { bpm: 116, beats: 4, feel: 'step', when: ['warm'], age: 2,
    chords: 'G G D D D D G G C G D G C G D G',
    lead: 'G4:0.5 B4:0.5 D5:1 B4:0.5 D5:0.5 G5:1 | D5:1 B4:1 G4:2 | F#4:0.5 A4:0.5 D5:1 A4:0.5 D5:0.5 F#5:1 | D5:1 E5:1 A4:2 | F#5:0.5 E5:0.5 D5:1 C5:0.5 B4:0.5 A4:1 | D5:1 C5:1 A4:1 F#4:1 | G4:0.5 B4:0.5 D5:1 G5:1 D5:1 | B4:2 G4:1 r:1 | E5:0.5 G5:0.5 E5:1 C5:1 E5:1 | D5:0.5 G5:0.5 D5:1 B4:2 | A4:0.5 B4:0.5 C5:1 D5:1 F#4:1 | G4:1 B4:1 D5:2 | E5:0.5 G5:0.5 E5:1 C5:1 E5:1 | D5:0.5 G5:0.5 D5:1 B4:2 | A4:0.5 B4:0.5 C5:1 F#4:1 A4:1 | G4:3 r:1' },
  winterveld: { bpm: 68, beats: 3, feel: 'pick', when: ['cold'],
    chords: 'Em C G D Em C D Em G D C Em Am C D Em',
    lead: 'E4:1 G4:1 B4:1 | C5:2 G4:1 | B4:2 D5:1 | A4:3 | G4:1 B4:1 E5:1 | E5:2 C5:1 | D5:1 A4:1 F#4:1 | E4:3 | D5:2 B4:1 | A4:1 F#4:1 A4:1 | G4:2 E4:1 | B4:3 | C5:1 A4:1 E4:1 | G4:2 C5:1 | A4:1 F#4:2 | E4:3' },
  aand: { bpm: 66, beats: 4, feel: 'pick', when: ['warm', 'cold'],
    chords: 'C Am F G C Am F G Am F C G Am F G C',
    lead: 'E4:2 G4:2 | A4:1 C5:1 E5:2 | C5:1 A4:1 F4:2 | G4:3 r:1 | G4:1 C5:1 E5:2 | C5:1 A4:1 E5:2 | F5:1 C5:1 A4:2 | B4:2 G4:2 | C5:2 E5:2 | A4:1 C5:1 F5:2 | E5:1 C5:1 G4:2 | D5:3 r:1 | C5:1 E5:1 A4:2 | C5:1 A4:1 F4:2 | G4:1 B4:1 D5:1 B4:1 | C5:4' },
};

const STEP = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (n) => { const m = /^([A-G]#?)(\d)$/.exec(n); return STEP[m[1]] + 12 * (Number(m[2]) + 1); };
export function chord(name) { const minor = name.endsWith('m'), root = STEP[minor ? name.slice(0, -1) : name]; return { root, notes: [root, (root + (minor ? 3 : 4)) % 12, (root + 7) % 12] }; }
export const bars = (tune) => tune.lead.split('|').map((b) => b.trim().split(/\s+/).map((q) => { const [n, d] = q.split(':'); return { m: n === 'r' ? null : midi(n), d: Number(d) }; }));

// Every note of a tune, in seconds. Twice through: guitar leads first, then the concertina takes over.
export function score(name) {
  const T = TUNES[name], beat = 60 / T.bpm, lead = bars(T), chords = T.chords.split(' ').map(chord), out = [], size = lead.length * T.beats;
  const add = (voice, b, m, d, v) => out.push({ voice, t: b * beat, m, d: d * beat, v });
  const near = (pc, low) => low + ((pc - low) % 12 + 12) % 12;       // the lowest note of this pitch at or above `low`
  for (let pass = 0; pass < 2; pass++) lead.forEach((bar, i) => {
    let b = (pass * lead.length + i) * T.beats; const c = chords[i], bass = near(c.root, 40), [x, y, z] = c.notes.map((n) => near(n, 52)).sort((p, q) => p - q);
    if (T.feel === 'waltz') { add('bass', b, bass, 2, 0.5); for (const k of [1, 2]) [x, y, z].forEach((m, j) => add('guitar', b + k + j * 0.02, m, 1, 0.2)); }
    else if (T.feel === 'step') [0, 1, 2, 3].forEach((k) => { if (k % 2 === 0) add('bass', b + k, k ? near(c.notes[2], 40) : bass, 1, 0.5); else [x, y, z].forEach((m, j) => add('guitar', b + k + j * 0.015, m, 0.6, 0.2)); });
    else if (T.feel === 'walk') { add('bass', b, bass, 2, 0.5); add('bass', b + 2, near(c.notes[2], 40), 2, 0.38); [x, y, z, y].forEach((m, j) => add('guitar', b + 0.5 + j, m, 1.5, 0.2)); }
    else { add('bass', b, bass, T.beats, 0.42); [x, y, z, y, z, y, x].slice(0, T.beats * 2 - 1).forEach((m, j) => add('guitar', b + 0.5 + j * 0.5, m, 2, 0.17)); }
    for (const n of bar) { if (n.m !== null) { if (pass) { add('concertina', b, n.m, n.d * 0.94, 0.5); } else add('guitar', b, n.m, Math.max(n.d, 1.5), 0.55); } b += n.d; }
  });
  // a last chord to finish on
  const c = chords[0]; if (chords.at(-1).root === c.root) { add('bass', size * 2, near(c.root, 40), 4, 0.45); c.notes.forEach((n, j) => add('guitar', size * 2 + 0.06 * (j + 1), near(n, 52), 4, 0.25)); }
  return { notes: out.sort((p, q) => p.t - q.t), length: size * 2 * beat + 3 };
}

export function choose(s, last, rnd = Math.random) {
  const cold = Math.floor(s.t / MONTH) % 12 >= 9 ? 'cold' : 'warm', ok = Object.keys(TUNES).filter((k) => TUNES[k].when.includes(cold) && (TUNES[k].age || 0) <= s.age), fresh = ok.filter((k) => k !== last);
  return !last && cold === 'warm' ? 'uitspan' : fresh[Math.floor(rnd() * fresh.length)];
}
