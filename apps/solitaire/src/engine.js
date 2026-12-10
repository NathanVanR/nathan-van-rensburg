/* Klondike rules. Pure functions: every move returns a new state, or null when it is not legal.

   A card is { id, s, r, up }: suit s is 0-3 (spades, hearts, diamonds, clubs), rank r is 1-13.
   A state is { stock, waste, found: [4 piles], tab: [7 piles], draw: 1 | 3, moves, seed }.
   Piles are arrays with the top card last. */

export const SUITS = ['♠', '♥', '♦', '♣'];
export const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_NAMES = ['', 'ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];

export const isRed = c => c.s === 1 || c.s === 2;
export const cardName = c => `${RANK_NAMES[c.r]} of ${SUIT_NAMES[c.s]}`;
const top = pile => pile[pile.length - 1];

/* Small seeded generator (mulberry32), so a seed always deals the same game. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
/* The daily deal: the same seed for everyone on the same calendar day, e.g. 20261210. */
export const dailySeed = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

export function deal(seed, draw = 1) {
  const random = rng(seed);
  const deck = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ id: s * 13 + r - 1, s, r, up: false });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const tab = [];
  for (let col = 0; col < 7; col++) {
    const pile = deck.splice(0, col + 1);
    pile[pile.length - 1] = { ...pile[pile.length - 1], up: true };
    tab.push(pile);
  }
  return { stock: deck, waste: [], found: [[], [], [], []], tab, draw, moves: 0, seed };
}

/* Can these cards (first one leading) go on that tableau pile / foundation? */
export function fitsTab(card, pile) {
  const t = top(pile);
  if (!t) return card.r === 13;
  return t.up && isRed(t) !== isRed(card) && t.r === card.r + 1;
}
export function fitsFound(card, pile) {
  const t = top(pile);
  if (!t) return card.r === 1;
  return t.s === card.s && t.r + 1 === card.r;
}

/* The cards a source would carry: one card from waste or a foundation, or a face-up run from the tableau. */
export function pick(state, src) {
  if (src.from === 'waste') return state.waste.length ? [top(state.waste)] : null;
  if (src.from === 'found') { const p = state.found[src.pile]; return p.length ? [top(p)] : null; }
  if (src.from === 'tab') {
    const pile = state.tab[src.col];
    const cards = pile.slice(src.idx);
    if (!cards.length || !cards[0].up) return null;
    for (let i = 1; i < cards.length; i++) {
      if (isRed(cards[i]) === isRed(cards[i - 1]) || cards[i].r + 1 !== cards[i - 1].r) return null;
    }
    return cards;
  }
  return null;
}

const clone = s => ({ ...s, stock: s.stock.slice(), waste: s.waste.slice(), found: s.found.map(p => p.slice()), tab: s.tab.map(p => p.slice()) });

export function move(state, src, dst) {
  const cards = pick(state, src);
  if (!cards) return null;
  if (dst.to === 'found') {
    if (cards.length !== 1 || !fitsFound(cards[0], state.found[dst.pile])) return null;
    if (src.from === 'found' && src.pile === dst.pile) return null;
  } else if (dst.to === 'tab') {
    if (src.from === 'tab' && src.col === dst.col) return null;
    if (!fitsTab(cards[0], state.tab[dst.col])) return null;
  } else return null;

  const next = clone(state);
  if (src.from === 'waste') next.waste.pop();
  else if (src.from === 'found') next.found[src.pile].pop();
  else {
    const pile = next.tab[src.col];
    pile.splice(src.idx);
    const t = top(pile);
    if (t && !t.up) pile[pile.length - 1] = { ...t, up: true };
  }
  if (dst.to === 'found') next.found[dst.pile].push(cards[0]);
  else next.tab[dst.col].push(...cards);
  next.moves = state.moves + 1;
  return next;
}

/* Turn over one or three cards, or put the waste back face down when the stock is empty. */
export function drawStock(state) {
  if (!state.stock.length && !state.waste.length) return null;
  const next = clone(state);
  if (!next.stock.length) {
    next.stock = next.waste.reverse().map(c => ({ ...c, up: false }));
    next.waste = [];
  } else {
    const n = Math.min(state.draw, next.stock.length);
    for (let i = 0; i < n; i++) next.waste.push({ ...next.stock.pop(), up: true });
  }
  next.moves = state.moves + 1;
  return next;
}

/* Every legal destination for a source, best first: a foundation, then a non-empty column, then an empty one.
   Columns are tried left to right starting after the source column. Moving a king that already heads its
   column into another empty column is left out because it changes nothing. */
export function destinations(state, src) {
  const cards = pick(state, src);
  if (!cards) return [];
  const out = [];
  if (cards.length === 1) {
    for (let p = 0; p < 4; p++) if (move(state, src, { to: 'found', pile: p })) out.push({ to: 'found', pile: p });
  }
  const start = src.from === 'tab' ? src.col + 1 : 0;
  const filled = [], empty = [];
  for (let k = 0; k < 7; k++) {
    const col = (start + k) % 7;
    if (!move(state, src, { to: 'tab', col })) continue;
    if (state.tab[col].length) filled.push({ to: 'tab', col });
    else if (!(src.from === 'tab' && src.idx === 0)) empty.push({ to: 'tab', col });
  }
  return out.concat(filled, empty);
}

export const isWon = state => state.found.every(p => p.length === 13);

/* Once every card is face up and the stock and waste are empty, the game can finish itself. */
export const canAutoFinish = state =>
  !isWon(state) && !state.stock.length && !state.waste.length && state.tab.every(p => p.every(c => c.up));

/* The next card to send home while finishing: the lowest card that fits a foundation. */
export function autoStep(state) {
  let best = null;
  for (let col = 0; col < 7; col++) {
    const pile = state.tab[col];
    if (!pile.length) continue;
    const c = top(pile);
    if (best && c.r >= best.r) continue;
    for (let p = 0; p < 4; p++) {
      if (fitsFound(c, state.found[p])) { best = { r: c.r, src: { from: 'tab', col, idx: pile.length - 1 }, dst: { to: 'found', pile: p } }; break; }
    }
  }
  return best && move(state, best.src, best.dst);
}

/* True when no move is left: nothing fits anywhere and drawing through the stock can not help. Used to say so. */
export function isStuck(state) {
  if (isWon(state)) return false;
  const pool = state.stock.concat(state.waste);
  // A king that could use an empty column: anywhere in the stock or waste, or face up on top of other cards.
  const homelessKing = pool.some(c => c.r === 13) || state.tab.some(p => p.some((c, i) => i > 0 && c.up && c.r === 13));
  for (let col = 0; col < 7; col++) {
    const pile = state.tab[col];
    for (let idx = 0; idx < pile.length; idx++) {
      if (!pile[idx].up) continue;
      // Moving a run only counts if it achieves something: it turns a card over, frees a card for a foundation,
      // or empties a column that a king is waiting for. Shuffling runs back and forth does not.
      const under = pile[idx - 1];
      const helps = under ? !under.up || state.found.some(p => fitsFound(under, p)) : homelessKing;
      for (const d of destinations(state, { from: 'tab', col, idx })) {
        if (d.to === 'found' || helps) return false;
      }
    }
  }
  for (const c of pool) {
    if (state.found.some(p => fitsFound(c, p)) || state.tab.some(p => fitsTab(c, p))) return false;
  }
  return true;
}
