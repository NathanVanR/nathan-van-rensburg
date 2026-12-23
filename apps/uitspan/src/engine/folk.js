// Families: who they are, what they are good at, what they ask for, and the stories they start.
// A choice made now can put something in s.later, which comes back seasons afterwards.
import { MONTH, RES, FOODS, BLD } from './data.js';
import { mark } from './chronicle.js';

const SURNAMES = ['Botha', 'Nel', 'Steyn', 'Venter', 'Swart', 'Coetzee', 'Fourie', 'Olivier', 'Lombard', 'Joubert', 'Viljoen', 'Smit', 'Kotze', 'Bester', 'Vermaak', 'Cronje', 'Roos', 'Theron'];
export const SKILL = {
  farm: { name: 'Farmers', em: '🌽', d: 'Work a third faster in fields' }, herd: { name: 'Herders', em: '🐄', d: 'Work a third faster with animals, and are steady against lions' },
  build: { name: 'Builders', em: '🪚', d: 'Build a third faster, and bank up walls faster' }, craft: { name: 'Craftspeople', em: '🔨', d: 'Work a third faster in workshops' },
  hunt: { name: 'Hunters', em: '🎯', d: 'Gather a third faster, and are the best against lions' }, heal: { name: 'Healers', em: '🌿', d: 'Everyone recovers faster, and the injured are likelier to live' },
  trade: { name: 'Traders', em: '🪙', d: 'A wagon earns 15% more when they drive it' },
};
export const TEMPER = {
  proud: { name: 'Proud', d: 'A kept promise pleases them more. A broken one hurts more.' }, patient: { name: 'Patient', d: 'They wait longer, and forgive more.' },
  hot: { name: 'Hot-headed', d: 'Quick to quarrel, and first to run at trouble.' }, kind: { name: 'Warm-hearted', d: 'They remember a kindness, and give it back.' },
};
export const MAX_FAM = 14;
const WANT_BUILD = { veg: 0, coop: 0, well: 1, goats: 1, sheep: 1, orchard: 2, clayhouse: 2, church: 3, school: 3, stonehouse: 3, market: 4, brewery: 4 };
const WANT_GIVE = [
  { age: 0, r: 'meat', n: 14, why: 'for a grandmother’s birthday' }, { age: 0, r: 'timber', n: 18, why: 'to mend their wagon' }, { age: 0, r: 'veg', n: 12, why: 'for a sick child' },
  { age: 0, r: 'maize', n: 16, why: 'to put by for winter' }, { age: 1, r: 'hides', n: 5, why: 'for beds and straps' }, { age: 1, r: 'tools', n: 4, why: 'because theirs are worn out' },
  { age: 2, r: 'leather', n: 5, why: 'for new veldskoene' }, { age: 2, r: 'coffee', n: 4, why: 'for visitors' }, { age: 3, r: 'cloth', n: 6, why: 'for Sunday clothes' },
];
const clamp = (v) => Math.max(0, Math.min(100, v));
const pick = (a, rng) => a[Math.floor(rng() * a.length)];

export const famOf = (s, id) => s.fam.find((f) => f.id === id);
export const the = (f) => (f ? `the ${f.nm}s` : 'a family');
export const The = (f) => (f ? `The ${f.nm}s` : 'A family');
export const fullName = (s, p) => { const f = famOf(s, p.fam); return f ? `${p.nm} ${f.nm}` : p.nm; };
export const everyone = (s) => [...s.ppl, ...s.treks.flatMap((t) => t.crew)];
export const membersOf = (s, id) => everyone(s).filter((p) => p.fam === id);
export const mood = (f) => (f.hap >= 75 ? 'Happy' : f.hap >= 50 ? 'Content' : f.hap >= 30 ? 'Unhappy' : 'Close to leaving');
export const hasSkill = (s, skill) => s.fam.some((f) => f.skill === skill && f.hap >= 30);
export const wantText = (w) => (w.k === 'give' ? `${w.n} ${RES[w.r].name.toLowerCase()} ${w.why}` : `a new ${BLD[w.type].name.toLowerCase()}`);
const doneCount = (s, type) => s.bld.filter((b) => b.type === type && b.prog >= 1).length;

export function newFamily(s, rng, starter = false) {
  const free = SURNAMES.filter((n) => !s.fam.some((f) => f.nm === n)), used = s.fam.map((f) => f.skill);
  const all = Object.keys(SKILL).filter((k) => !starter || !['heal', 'trade'].includes(k)), fresh = all.filter((k) => !used.includes(k));
  const f = { id: s.fid++, nm: pick(free.length ? free : SURNAMES, rng), skill: pick(fresh.length ? fresh : all, rng), tmp: pick(Object.keys(TEMPER), rng), hap: 62, want: null, kept: 0, broke: 0, t: s.t };
  s.fam.push(f); return f;
}
// How fast this person does this work: skill, and how content the family is.
export function knack(s, p, b, act) {
  const f = famOf(s, p.fam); if (!f) return 1; const kind = b && BLD[b.type].kind;
  const good = act === 'build' ? f.skill === 'build' : (f.skill === 'farm' && kind === 'field') || (f.skill === 'herd' && kind === 'herd') || (f.skill === 'craft' && kind === 'craft') || (f.skill === 'hunt' && kind === 'gather');
  return (good ? 1.33 : 1) * (0.82 + 0.3 * f.hap / 100);
}

// Why a family is unhappy, worst first, in words that say what would help.
export function whyUnhappy(s, f, parts) {
  const o = []; if (s.hungry) o.push('People are going hungry. Store more food.'); if (s.cold) o.push('There is no firewood. Cut more timber.');
  if (s.feud && (s.feud.a === f.id || s.feud.b === f.id)) o.push(`They are not speaking to ${the(famOf(s, s.feud.a === f.id ? s.feud.b : s.feud.a))}.`);
  if (f.sore && s.t - f.sore < MONTH * 8) o.push('You did not give them what they asked for.');
  if (f.grief && s.t - f.grief < MONTH * 8) o.push('They are mourning somebody.');
  const low = Object.entries(parts).sort((a, b) => a[1] - b[1])[0]; if (o.length < 2 && low[1] < 0.5) o.push({ food: 'They eat the same food every day. Grow other kinds.', homes: 'They want better homes, with water nearby.', clothes: 'Their clothes are worn out. Make leather or cloth.', faith: 'They miss church and school. Evening readings would help.', leisure: 'It is all work here. Coffee, brandy or a feast would help.' }[low[0]]);
  return o.slice(0, 2);
}
export const PARCEL = 12, feastCost = (s) => Math.ceil(s.ppl.length * 1.2);

export function createFolk(s, h) {
  const { rng, say, unlocked } = h, fam = (id) => famOf(s, id);
  const hap = (id, n) => { const f = fam(id); if (!f) return; f.hap = clamp(f.hap + n * (f.tmp === 'proud' ? 1.35 : f.tmp === 'patient' && n < 0 ? 0.65 : 1)); };
  const later = (months, k, d) => s.later.push({ at: s.t + months * MONTH, k, d });
  const tidy = () => { s.fam = s.fam.filter((f) => membersOf(s, f.id).length); if (s.feud && (!fam(s.feud.a) || !fam(s.feud.b))) s.feud = null; };
  function gone(p) { s.ppl = s.ppl.filter((o) => o !== p); tidy(); }
  function die(p, how, year = '') { const n = fullName(s, p), f = fam(p.fam); if (f) f.grief = s.t; hap(p.fam, -12); say(s, `${n} ${how}`, 'bad'); mark(s, '🕯️', `${n} ${how}`, year || `The year we lost ${n}`, 4); gone(p); }

  /* ----- asking for things ----- */
  function newWant() {
    const open = s.fam.filter((f) => !f.want); if (!open.length || s.fam.length - open.length >= (s.fam.length > 5 ? 2 : 1)) return;
    const f = pick(open, rng), builds = Object.keys(WANT_BUILD).filter((t) => WANT_BUILD[t] <= s.age && WANT_BUILD[t] >= s.age - 2 && unlocked(t) && !s.fam.some((o) => o.want?.type === t) && (!BLD[t].beds || h.spare() < 10) && ((BLD[t].cat !== 'town' && t !== 'brewery') || !doneCount(s, t))), gives = WANT_GIVE.filter((g) => g.age <= s.age && g.age >= s.age - 2);
    const wait = (n) => s.t + (f.tmp === 'patient' ? n * 1.5 : n) * MONTH;
    if (rng() < 0.45 && builds.length) { const type = pick(builds, rng); f.want = { k: 'build', type, base: doneCount(s, type), by: wait(BLD[type].cat === 'town' ? 14 : 9) }; }
    else { const g = pick(gives, rng); f.want = { k: 'give', r: g.r, n: g.n, why: g.why, by: wait(6) }; }
    say(s, `${The(f)} ask for ${wantText(f.want)}.`);
  }
  function kept(f) { const w = f.want; f.want = null; f.kept++; hap(f.id, 17); say(s, `${The(f)} have what they asked for. They will not forget it.`, 'good'); if (w.k === 'build') mark(s, BLD[w.type].em, `A ${BLD[w.type].name.toLowerCase()} went up, as promised to ${the(f)}.`); if (f.tmp === 'kind' && f.kept % 2) later(4 + rng() * 5, 'thanks', { a: f.id }); }
  function give(id) { const f = fam(id), w = f?.want; if (!w || w.k !== 'give') return 'They are not asking for that'; if (s.res[w.r] < w.n) return `You need ${w.n} ${RES[w.r].name.toLowerCase()}`; s.res[w.r] -= w.n; kept(f); return ''; }
  function check() {
    for (const f of s.fam) { const w = f.want; if (!w) continue;
      if (w.k === 'build' && doneCount(s, w.type) > w.base) kept(f);
      else if (!w.soon && s.t <= w.by && w.by - s.t < MONTH * 1.5) { w.soon = 1; say(s, `${The(f)} are still waiting for ${wantText(w)}. They will not wait much longer.`, 'bad'); }
      else if (s.t > w.by) { f.want = null; f.broke++; f.sore = s.t; hap(f.id, -14); say(s, `${The(f)} waited for ${wantText(w)}, and it never came.`, 'bad'); } }
  }

  /* ----- stories ----- */
  // Choose the people a story is about. Returns null when nobody fits.
  function cast(k) {
    const F = s.fam.slice(), any = () => F.splice(Math.floor(rng() * F.length), 1)[0], one = (f, sex) => { const l = s.ppl.filter((p) => p.fam === f.id && !p.hurt && (sex === undefined || p.f === sex)); return l.length ? pick(l, rng) : null; };
    if (k === 'stranger') return {};
    if (k === 'leaving') { const f = F.filter((q) => q.warn).sort((a, b) => a.hap - b.hap)[0] || F[0]; return f ? { a: f.id } : null; }
    if (k === 'feud') { if (s.feud || F.length < 2) return null; F.sort((a, b) => (b.tmp === 'hot') - (a.tmp === 'hot') || a.hap - b.hap); const a = F.shift(), b = any(); return { a: a.id, b: b.id, over: pick(['a boundary stone', 'an ox that was borrowed and came back lame', 'water from the furrow', 'a debt from the old Colony'], rng) }; }
    if (k === 'wedding') { for (let i = 0; i < 6 && F.length > 1; i++) { const a = any(), p = one(a, false); if (!p) continue; for (const b of F) { if (s.wed.some((w) => (w[0] === a.id && w[1] === b.id) || (w[0] === b.id && w[1] === a.id))) continue; const q = one(b, true); if (q) return { a: a.id, b: b.id, p: p.id, q: q.id }; } } return null; }
    const a = any(), p = a && one(a); if (!p) return null; return { a: a.id, p: p.id };
  }
  function tell(k) { const d = cast(k); if (!d || s.ask) return false; s.ask = k; s.askD = d; return true; }
  const LATER = {
    grudge({ a, b }) { const A = fam(a), B = fam(b); if (!A || !B) return; if (A.hap < 45) { hap(a, -12); say(s, `${The(A)} still have not forgiven ${the(B)}, or you.`, 'bad'); mark(s, '⚡', `${The(A)} let an old quarrel with ${the(B)} grow worse.`); } else { s.feud = null; hap(a, 6); hap(b, 6); say(s, `${The(A)} and ${the(B)} have shaken hands at last.`, 'good'); mark(s, '🤝', `${The(A)} and ${the(B)} made peace.`, 'The year of the handshake', 2); } },
    repay({ a, nm }) { const f = fam(a); if (!f) return; h.add('meat', 24); h.add('maize', 20); hap(a, 6); say(s, `${nm} has worked off the debt twice over. The stores are fuller for it.`, 'good'); mark(s, '🥩', `${nm}, once forgiven for stealing, filled the stores for everyone.`, 'The year mercy was repaid', 3); },
    again({ a, nm }) { if (!fam(a)) return; for (const f of FOODS) s.res[f] *= 0.85; say(s, `${nm} has been at the food store again. Part of it is gone.`, 'bad'); mark(s, '🗝️', `${nm} was forgiven once, and stole again.`); for (const f of s.fam) if (f.id !== a) hap(f.id, -4); },
    thanks({ a }) { const f = fam(a); if (!f || f.hap < 45) return; const r = pick(['meat', 'timber', 'hides', 'maize'], rng); h.add(r, 20); say(s, `${The(f)} left 20 ${RES[r].name.toLowerCase()} at the store, to thank you.`, 'good'); mark(s, '🎁', `${The(f)} gave back what they could, in thanks.`); },
    settle() { const f = h.settlers(2); if (!f) return; f.hap = 85; say(s, `The stranger you nursed is well, and has sent for family. ${The(f)} are staying.`, 'good'); mark(s, '🌅', `The stranger we nursed came back with family: ${the(f)}, ${SKILL[f.skill].name.toLowerCase()} by trade.`, 'The year the stranger stayed', 3); },
    purse() { s.rds += 35; say(s, 'A rider brings 35 rixdollars from the stranger you once nursed.', 'good'); mark(s, '🪙', 'The stranger we nursed sent money, and thanks.'); },
    elope({ p, q }) { const l = s.ppl.filter((o) => o.id === p || o.id === q); if (l.length < 2) return; const n = l.map((o) => fullName(s, o)); for (const o of l) { hap(o.fam, -12); gone(o); } say(s, `${n[0]} and ${n[1]} rode away together in the night.`, 'bad'); mark(s, '🌙', `${n[0]} and ${n[1]} were forbidden to marry, and rode away together.`, 'The year of the elopement', 3); },
    drift() { h.add('maize', 30); s.good.hlubi = Math.min(100, s.good.hlubi + 4); say(s, 'The Hlubi homestead that shares your drift has sent 30 maize. It was a good harvest for them.', 'good'); mark(s, '🏘️', 'Our Hlubi neighbours sent maize, because we share the drift.', 'The year of the shared river', 2); },
  };

  const aim = (now, to) => (to - now) * (to > now ? 0.12 : 0.05);   // moods mend faster than they sour
  // Two things you can always do for people, whatever they are asking for.
  const canParcel = (id) => { const f = fam(id); return !!f && (f.fed === undefined || s.t - f.fed >= MONTH * 2) && FOODS.reduce((n, r) => n + s.res[r], 0) >= PARCEL; };
  function parcel(id) { if (!canParcel(id)) return false; const f = fam(id); eat(s, PARCEL); f.fed = s.t; hap(id, 14); say(s, `${The(f)} thank you for the food.`, 'good'); return true; }
  const canFeast = () => (s.feastAt === undefined || s.t - s.feastAt >= MONTH * 4) && FOODS.reduce((n, r) => n + s.res[r], 0) >= feastCost(s);
  function feast() { if (!canFeast()) return false; eat(s, feastCost(s)); s.feastAt = s.t; for (const f of s.fam) hap(f.id, 12); s.merry = Math.min(1, s.merry + 0.2); say(s, 'Everyone put down their tools, and there was music until late.', 'good'); mark(s, '🎻', 'There was a feast for the whole settlement.'); return true; }
  // A family says it is thinking of leaving, and then gives you months to change its mind.
  function restless() {
    for (const f of s.fam) { if (f.warn && f.hap >= 28) { delete f.warn; say(s, `${The(f)} have decided to stay.`, 'good'); } else if (!f.warn && f.hap < 20) { f.warn = s.t; say(s, `${The(f)} are thinking of leaving. Open People to see why.`, 'bad'); } }
    return s.fam.length > 1 && s.fam.some((f) => f.warn && s.t - f.warn >= MONTH * 3.5) && (s.leftAt === undefined || s.t - s.leftAt >= MONTH * 5);
  }

  function month(m) {
    for (const f of s.fam) { const feud = s.feud && (s.feud.a === f.id || s.feud.b === f.id); f.hap = clamp(f.hap + aim(f.hap, 43 + s.quality * 0.4 - (feud ? 16 : 0)) - (s.hungry ? 4 : 0) - (s.cold ? 2 : 0)); }
    for (const l of s.later.filter((q) => q.at <= s.t)) { s.later = s.later.filter((q) => q !== l); LATER[l.k]?.(l.d || {}); }
    check(); tidy(); if (rng() < 0.4) newWant(); const going = restless();
    if (s.ask || s.crisis) return;
    if (going && tell('leaving')) { s.leftAt = s.t; return; }
    if (m < s.nextStory) return;
    const o = [['theft', s.ppl.length > 8 ? 1 : 0], ['feud', 1.2], ['wedding', 1.3], ['stranger', s.wasStranger ? 0 : 0.9], ['debt', s.age ? 0.8 : 0]].filter((q) => q[1] && q[0] !== s.lastStory);
    let r = rng() * o.reduce((a, b) => a + b[1], 0), k = o[0][0]; for (const [id, w] of o) { r -= w; if (r <= 0) { k = id; break; } }
    if (tell(k)) { s.nextStory = m + 2 + Math.floor(rng() * 3); s.lastStory = k; if (k === 'stranger') s.wasStranger = true; }
  }
  return { month, parcel, canParcel, feast, canFeast, give, check, cast, hap, later, die, gone, tidy, fam };
}

/* ---------- the choices ---------- */
const F = (s, id) => famOf(s, id), P = (s, id) => { const p = everyone(s).find((o) => o.id === id); return p ? fullName(s, p) : 'Somebody'; };
const eat = (s, n) => { for (const f of FOODS.slice().sort((a, b) => s.res[b] - s.res[a])) { const k = Math.min(n, s.res[f]); s.res[f] -= k; n -= k; } };
function side(win, lose, h, s) { const A = F(s, win), B = F(s, lose); if (!A || !B) return; h.hap(win, 12); h.hap(lose, -14); s.feud = { a: lose, b: win }; h.later(4 + h.rng() * 5, 'grudge', { a: lose, b: win }); h.say(`You sided with ${the(A)}. ${The(B)} walked out without a word.`); h.mark('⚖️', `${The(A)} and ${the(B)} quarrelled, and ${the(A)} were given their way.`, 'The year of the quarrel', 2); }
export const STORY = {
  feud: { em: '⚡', title: (s, d) => `${The(F(s, d.a))} against ${the(F(s, d.b))}`, text: (s, d) => `They are shouting over ${d.over || 'a boundary stone'}. Half the settlement is watching, and everyone wants to know what you will say.`, opts: [
    { t: (s, d) => `Side with ${the(F(s, d.a))}`, d: 'They will be grateful. The others will carry it for a long time.', run: (s, h, d) => side(d.a, d.b, h, s) },
    { t: (s, d) => `Side with ${the(F(s, d.b))}`, d: 'They will be grateful. The others will carry it for a long time.', run: (s, h, d) => side(d.b, d.a, h, s) },
    { t: 'Make them settle it over a meal', food: 20, d: 'Costs 20 food. If both families are content it ends here. If not, it gets worse.', run: (s, h, d) => { eat(s, 20); const A = F(s, d.a), B = F(s, d.b); if (!A || !B) return; if (A.hap + B.hap >= 105) { h.hap(d.a, 6); h.hap(d.b, 6); h.say(`${The(A)} and ${the(B)} ate, argued, and laughed in the end.`, 'good'); h.mark('🍲', `A quarrel between ${the(A)} and ${the(B)} ended at one table.`); } else { h.hap(d.a, -9); h.hap(d.b, -9); s.feud = { a: d.a, b: d.b }; h.later(6, 'grudge', { a: d.a, b: d.b }); h.say('The meal ended with a broken plate. They will not speak to each other.', 'bad'); h.mark('🍽️', `${The(A)} and ${the(B)} would not eat at one table.`, 'The year of the quarrel', 2); } } }] },
  wedding: { em: '💍', title: 'A question of marriage', text: (s, d) => `${P(s, d.p)} and ${P(s, d.q)} want to marry.${s.feud && [s.feud.a, s.feud.b].includes(d.a) && [s.feud.a, s.feud.b].includes(d.b) ? ' Their families are not speaking.' : ''} They ask for your blessing.`, opts: [
    { t: 'Give them a feast', food: 35, d: 'Costs 35 food. Both families, and everyone else, will be glad.', run: (s, h, d) => { eat(s, 35); wed(s, h, d, 16); for (const f of s.fam) h.hap(f.id, 4); s.merry = Math.min(1, s.merry + 0.3); h.mark('💍', `${P(s, d.p)} married ${P(s, d.q)}, and the whole valley danced.`, 'The year of the wedding', 2.5); } },
    { t: 'A quiet blessing', d: 'Costs nothing. The families are pleased enough.', run: (s, h, d) => { wed(s, h, d, 5); h.mark('💍', `${P(s, d.p)} married ${P(s, d.q)}.`); } },
    { t: 'Tell them to wait', d: 'You need them both at work. They may not listen.', run: (s, h, d) => { h.hap(d.a, -8); h.hap(d.b, -8); if (h.rng() < 0.6) h.later(2 + h.rng() * 3, 'elope', { p: d.p, q: d.q }); h.say('They went away without arguing. That is what worries you.'); } }] },
  theft: { em: '🗝️', title: 'Caught at the store', text: (s, d) => `${P(s, d.p)} was found in the food store at night, with a full sack.`, opts: [
    { t: 'Forgive it', d: 'The family will be grateful. Others will grumble. It may be repaid, or repeated.', run: (s, h, d) => { const f = F(s, d.a); h.hap(d.a, 12); for (const o of s.fam) if (o.id !== d.a) h.hap(o.id, -4); h.later(4 + h.rng() * 5, h.rng() < (f?.tmp === 'kind' ? 0.9 : f?.tmp === 'hot' ? 0.4 : 0.62) ? 'repay' : 'again', { a: d.a, nm: P(s, d.p) }); h.mark('🗝️', `${P(s, d.p)} was caught stealing food, and was forgiven.`); h.say('You let it go. People will remember that, one way or the other.'); } },
    { t: 'Make the family pay it back', d: 'You get 15 food. The family is ashamed.', run: (s, h, d) => { h.add('meat', 15); h.hap(d.a, -11); h.say('The sack went back, and more with it.'); h.mark('🗝️', `${P(s, d.p)} stole from the store, and the family paid it back.`); } },
    { t: (s, d) => `Send ${P(s, d.p)} away`, d: 'You lose a pair of hands. The other families will feel safer.', run: (s, h, d) => { const p = s.ppl.find((o) => o.id === d.p); if (p) { h.mark('🚶', `${P(s, d.p)} was sent away for stealing.`, 'The year of the empty sack', 2); h.say(`${P(s, d.p)} walked out of the valley alone.`, 'bad'); h.hap(d.a, -26); h.gone(p); } for (const o of s.fam) if (o.id !== d.a) h.hap(o.id, 5); } }] },
  stranger: { em: '🌧️', title: 'A stranger in the rain', text: 'A traveller has fallen from the saddle at the edge of camp, burning with fever. Nobody knows the face.', opts: [
    { t: 'Take the stranger in', food: 10, d: 'Costs 10 food, and the fever may spread. It could be worth it one day.', run: (s, h) => { eat(s, 10); s.health = Math.max(20, s.health - 9); h.later(3 + h.rng() * 4, h.rng() < 0.65 ? 'settle' : 'purse', {}); h.say('You made up a bed by the fire. By morning two others were coughing.'); h.mark('🌧️', 'A sick stranger was taken in.'); } },
    { t: 'Leave food and keep away', d: 'Costs 5 food. Safe, but not something to be proud of.', run: (s, h) => { eat(s, 5); for (const f of s.fam) h.hap(f.id, f.tmp === 'kind' ? -10 : -3); h.say('In the morning the food was untouched, and the horse stood alone.'); h.mark('🐎', 'A stranger died outside the camp, and we buried them without a name.', 'The year of the nameless grave', 2); } }] },
  debt: { em: '📜', title: 'An old debt', text: (s, d) => `A rider has come for ${the(F(s, d.a))}. They owe 25 rixdollars in Pietermaritzburg, and he will take their oxen instead.`, opts: [
    { t: 'Pay it for them', rds: 25, d: 'Costs 25 rixdollars.', run: (s, h, d) => { s.rds = Math.max(0, s.rds - 25); h.hap(d.a, 24); h.later(5 + h.rng() * 5, 'thanks', { a: d.a }); h.say(`${The(F(s, d.a))} did not know what to say.`, 'good'); h.mark('📜', `The settlement paid a debt for ${the(F(s, d.a))}.`); } },
    { t: 'It is their own affair', d: 'They lose their oxen, and part of their trust in you.', run: (s, h, d) => { h.hap(d.a, -18); h.say(`${The(F(s, d.a))} watched their oxen go over the hill.`, 'bad'); } }] },
  leaving: { em: '🧳', title: (s, d) => `${The(F(s, d.a))} are packing`, text: (s, d) => `They have had enough. ${membersOf(s, d.a).length > 1 ? `All ${membersOf(s, d.a).length} of them` : 'The last of them'} ${membersOf(s, d.a).length > 1 ? 'are' : 'is'} loading a wagon, and they are ${(SKILL[F(s, d.a)?.skill] || SKILL.farm).name.toLowerCase()} you may not easily replace.`, opts: [
    { t: 'Beg them to stay', food: 20, d: 'Costs 20 food. They will give you another chance.', run: (s, h, d) => { eat(s, 20); const f = F(s, d.a); if (f) { f.hap = 52; delete f.warn; } h.say(`${The(f)} have unpacked, for now.`); h.mark('🧳', `${The(f)} nearly left.`); } },
    { t: 'Let them go', d: 'They leave together, and take some food.', run: (s, h, d) => { const f = F(s, d.a), l = s.ppl.filter((p) => p.fam === d.a); eat(s, l.length * 3); h.mark('🧳', `${The(f)} left the valley${l.length > 1 ? `, all ${l.length} of them` : ''}, and did not look back.`, `The year ${the(f)} left`, 4); h.say(`${The(f)} have left the valley.`, 'bad'); for (const p of l) h.gone(p); } }] },
};
function wed(s, h, d, n) { h.hap(d.a, n); h.hap(d.b, n); s.wed.push([d.a, d.b]); if (s.feud && [s.feud.a, s.feud.b].includes(d.a) && [s.feud.a, s.feud.b].includes(d.b)) { s.feud = null; h.say('The wedding ended the quarrel between the families.', 'good'); } else h.say(`${P(s, d.p)} and ${P(s, d.q)} are married.`, 'good'); }
