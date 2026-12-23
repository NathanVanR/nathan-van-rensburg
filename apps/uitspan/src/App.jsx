import { useEffect, useReducer, useRef, useState } from 'react';
import { createWorld } from './three/world.js';
import { createMusic } from './audio/music.js';
import { quote, townPrice, unitsOf, CREW } from './engine/road.js';
import { createSim, newGame, upgradeCost, popOf, dateOf, foodOf, bedsOf, capOf, freeHands, workersOf, needsOf, qualityParts, canAfford, centreOf, dims, toolFactor, watered, monthOf, askOf, has } from './engine/sim.js';
import { CRISIS } from './engine/crisis.js';
import { SKILL, TEMPER, famOf, fullName, membersOf, mood, the, The, wantText, whyUnhappy, feastCost, PARCEL } from './engine/folk.js';
import { BREAK_JOB, BREAK_SLOTS, breakers } from './engine/firebreak.js';
import { chapters, storyText } from './engine/chronicle.js';
import { NEXT_HOME, RES, AGES, BLD, CATS, TECH, BRANCH, PARTNERS, TOWNS, WAGON_LOAD, LOT, MONTH, CROP, MONTHS } from './engine/data.js';
import { cellAt, N, NODE_NAME } from './engine/map.js';
import { findSpot } from './engine/bot.js';
import { VERSION, onUpdate } from './updates.js';

const KEY = 'uitspan.save';
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 && !s.over ? s : null; } catch { return null; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play without saving */ } };
const MUSIC = 'uitspan.music', wantsMusic = () => { try { return localStorage.getItem(MUSIC) !== 'off'; } catch { return true; } };
const version = `Version of ${new Date(`${VERSION}Z`).toLocaleString('en-ZA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`;
const n0 = (v) => Math.floor(v + 0.001);
const costText = (c) => Object.entries(c).map(([r, n]) => ({ r, n, em: r === 'rds' ? '🪙' : RES[r].em, name: r === 'rds' ? 'rixdollars' : RES[r].name }));
const haveOf = (s, r) => (r === 'rds' ? s.rds : s.res[r]);

function Cost({ s, cost }) { const list = costText(cost); return <span className="cost">{list.length ? list.map((c) => <span key={c.r} className={haveOf(s, c.r) >= c.n ? '' : 'short'} title={c.name}>{c.em} {c.n}</span>) : 'Free'}</span>; }
function Bar({ v, tone }) { return <span className="track"><i className={tone} style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} /></span>; }

// What to do next, for somebody playing for the first time.
function hint(s) {
  const n = (t) => s.bld.filter((b) => b.type === t).length, m = monthOf(s);
  if (s.age === 0) {
    if (!n('wood')) return ['wood', 'Build Woodcutters near the trees. You will need timber for everything.'];
    if (!n('maize') && m <= 3) return ['maize', 'Plant a maize field before the end of December, or go hungry in winter.'];
    if (!n('reed')) return ['reed', 'Build Reed cutters near the river, for thatch.'];
    if (!n('hunt')) return ['hunt', 'Build a Hunting camp near a blesbok herd, for meat and hides.'];
    if (!n('hut')) return ['hut', 'Build a hartbeeshuisie. Wagons are cold in winter.'];
    if (!n('veg')) return ['veg', 'Plant a vegetable patch. It grows quickly.'];
  }
  if (m >= 5 && m <= 9 && n('hut') && !breakers(s) && s.brk.cut.length < 25) return ['firebreak', 'Fires come from June to September. Put people on the firebreak before then.'];
  if (s.age === 1 && !n('forge')) return ['forge', 'Build a Field forge. Tools wear out, and worn tools slow everyone.'];
  return null;
}
const statusOf = (s, b) => {
  const B = BLD[b.type]; if (b.prog < 1) return b.was ? `Being upgraded: ${n0(b.prog * 100)}%. People still sleep here.` : `Being built: ${n0(b.prog * 100)}%`;
  if (B.kind === 'field') { const C = CROP[B.crop]; if (b.stage === 'fallow') return b.p > 0 ? `Planting: ${n0(b.p * 100)}%` : b.why || `Plant from ${MONTHS[C.from]} to ${MONTHS[C.to]}`; if (b.stage === 'grow') return b.rest ? 'Resting until next season' : `Growing: ${n0(b.p * 100)}%${b.dmg ? `, ${n0(b.dmg * 100)}% damaged` : ''}`; return `Ready: ${n0(b.left)} left to harvest`; }
  if (B.kind === 'herd') return `${n0(b.n)} of ${B.cap} animals${b.why ? `. ${b.why}` : ''}`;
  if (B.beds) return `Sleeps ${B.beds}. ${watered(s, b) ? 'Has clean water.' : 'Far from water: build a well nearby.'}`;
  if (B.slots) return workersOf(s, b.uid) ? b.why || 'Working' : 'Nobody works here yet';
  return 'In use';
};

export default function App() {
  const canvas = useRef(null), world = useRef(null), sim = useRef(null), speed = useRef(0), ghostRef = useRef(null), selRef = useRef(null);
  const [, tick] = useReducer((x) => x + 1, 0);
  const [tab, setTab] = useState(null), [cat, setCat] = useState('home'), [ghost, setGhost_] = useState(null), [sel, setSel_] = useState(null), [spd, setSpd_] = useState(1), [intro, setIntro] = useState(true), [toast, setToast] = useState(null), [who, setWho] = useState('smous'), [menu, setMenu] = useState(false), [age, setAge] = useState(null), [fail, setFail] = useState(''), [low, setLow] = useState(false), [ask2, setAsk2] = useState(null), [sure, setSure] = useState(false), [music, setMusic] = useState(wantsMusic), band = useRef(null), alarm = useRef(null);
  const hadSave = useRef(null), seen = useRef(0);
  if (!sim.current) { const s = load(); hadSave.current = !!s; sim.current = createSim(s || newGame(1 + Math.floor(Math.random() * 1e6))); seen.current = s && s.log[0] ? s.log[0].id : 0; }
  const S = sim.current, s = S.state;
  const toggleMusic = () => { const v = !music; setMusic(v); band.current?.set(v); try { localStorage.setItem(MUSIC, v ? 'on' : 'off'); } catch { /* not remembered */ } };
  const setSpd = (v) => { speed.current = v; setSpd_(v); };
  const flash = (text, tone = '') => { setToast({ text, tone, k: Math.random() }); };
  const setSel = (uid) => { selRef.current = uid; setSel_(uid); world.current?.setSelected(uid); };
  const setGhost = (g) => { if (g) { g = { ...g, why: sim.current.whyNot(g.type, g.ix, g.iz, g.rot) }; } ghostRef.current = g; setGhost_(g); world.current?.setGhost(g); };
  const moveGhost = (x, z) => { const g = ghostRef.current; if (!g) return; const { w, d } = dims(g.type, g.rot); const [i, j] = cellAt(x - w + 1, z - d + 1); const ix = Math.max(1, Math.min(N - 1 - w, i)), iz = Math.max(1, Math.min(N - 1 - d, j)); if (ix !== g.ix || iz !== g.iz) setGhost({ ...g, ix, iz }); };
  const handlers = useRef({}); handlers.current = {
    onGhost: moveGhost,
    onTap(x, z) {
      if (ghostRef.current) return moveGhost(x, z);
      if (sim.current.state.crisis) { setTab(null); setSel(null); if (!sim.current.danger.called()) sim.current.danger.call(6); sim.current.danger.rally(x, z); return tick(); }
      const [i, j] = cellAt(x, z), uid = sim.current.occupied(i, j); setTab(null);
      if (uid) return setSel(uid); setSel(null);
      const guest = world.current.traderAt(x, z); if (guest) { setWho(guest); setFail(''); return setTab('trade'); }
      const p = world.current.personAt(x, z); if (p) { const st = sim.current.state, f = famOf(st, p.fam), b = st.bld.find((q) => q.uid === p.job); return flash(`${fullName(st, p)}${p.hurt ? ', injured' : b ? `, at the ${BLD[b.type].name.toLowerCase()}` : p.job === BREAK_JOB ? ', on the firebreak' : ', free hands'}. ${The(f)}: ${mood(f).toLowerCase()}.`); }
      const n = world.current.nodeAt(x, z); if (n) flash(`${NODE_NAME[n.type]}: ${n0(sim.current.state.nodes[n.id])} left`);
    },
  };

  useEffect(() => {
    const w = createWorld(canvas.current, { speed: () => speed.current, onGhost: (...a) => handlers.current.onGhost(...a), onTap: (...a) => handlers.current.onTap(...a) });
    band.current = createMusic(() => sim.current.state);
    world.current = w; w.setSim(sim.current); if (import.meta.env.DEV) window.uitspan = { act: (n) => import('./engine/bot.js').then((m) => { for (let i = 0; i < n; i++) { m.act(sim.current); sim.current.run(2.5, 0.125); } return m.brief(sim.current.state); }), world: w, sim: sim.current, music: band.current };
    const t = setInterval(tick, 250), sv = setInterval(() => save(sim.current.state), 8000), bye = () => save(sim.current.state);
    addEventListener('pagehide', bye); document.addEventListener('visibilitychange', bye);
    return () => { clearInterval(t); clearInterval(sv); removeEventListener('pagehide', bye); document.removeEventListener('visibilitychange', bye); w.dispose(); band.current.dispose(); };
  }, []);
  useEffect(() => { const e = s.log[0]; if (e && e.id > seen.current) { const fresh = s.log.filter((l) => l.id > seen.current), top = fresh.find((l) => l.tone === 'bad') || fresh.find((l) => l.tone) || e; seen.current = e.id; if (!intro) flash(top.text, top.tone); } });
  // a new danger: slow down, and look at it
  useEffect(() => { const c = s.crisis, id = c ? c.k + c.pow : null; if (id === alarm.current) return; alarm.current = id; if (!c || intro) return; setGhost(null); setSel(null); setTab(null); if (spd > 1) setSpd(1); const [x, z] = c.k === 'fire' ? [c.brk[0] * 0.8, c.brk[1] * 0.8] : S.danger.spot(); world.current.focus(x, z, 62); });
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4200); return () => clearTimeout(t); }, [toast]);

  // A new version: load it at once on the title screen, or offer it during play.
  const [fresher, setFresher] = useState(false), update = () => { save(sim.current.state); location.reload(); };
  useEffect(() => onUpdate(() => setFresher(true)), []);
  useEffect(() => { if (fresher && intro) update(); }, [fresher, intro]);

  function start(fresh) {
    if (fresh) { sim.current = createSim(newGame(1 + Math.floor(Math.random() * 1e6))); seen.current = 1e9; world.current.setSim(sim.current); seen.current = sim.current.state.log[0].id; save(sim.current.state); if (import.meta.env.DEV) window.uitspan.sim = sim.current; }
    if (music) band.current.set(true);
    setIntro(false); setSure(false); setMenu(false); setSel(null); setGhost(null); setTab(null); setAsk2(null); setSpd(1); world.current.resetCam();
  }
  function choose(type) {
    if (!canAfford(s, BLD[type].cost)) { const c = costText(BLD[type].cost).find((q) => haveOf(s, q.r) < q.n); return flash(`You need ${Math.ceil(c.n - haveOf(s, c.r))} more ${c.name.toLowerCase()}`, 'bad'); }
    const p = findSpot(S, type) || [30, 40]; setTab(null); setSel(null); setGhost({ type, ix: p[0], iz: p[1], rot: 0 });
    const [x, z] = centreOf({ type, ix: p[0], iz: p[1], rot: 0 }); world.current.focus(x, z, 38);
  }
  function build() {
    const g = ghost, why = S.place(g.type, g.ix, g.iz, g.rot); if (why) return flash(why, 'bad');
    const again = ['hut', 'clayhouse', 'stonehouse'].includes(g.type) && canAfford(s, BLD[g.type].cost); if (again) { const p = findSpot(S, g.type); if (p) return setGhost({ ...g, ix: p[0], iz: p[1] }); } setGhost(null);
  }
  function turn() { const g = ghost, a = centreOf(g), rot = (g.rot + 1) % 4, { w, d } = dims(g.type, rot); setGhost({ ...g, rot, ix: Math.max(1, Math.min(N - 1 - w, Math.round((a[0] + 64) / 2 - w / 2))), iz: Math.max(1, Math.min(N - 1 - d, Math.round((a[1] + 64) / 2 - d / 2))) }); }

  const date = dateOf(s), food = foodOf(s), cap = capOf(s), needs = needsOf(s), ready = needs.every((n) => n.ok) && !s.won, tip = hint(s), next = needs.find((n) => !n.ok), selB = sel && s.bld.find((b) => b.uid === sel), months = food / Math.max(1, s.ppl.length * 1.44);
  const shown = ['timber', 'reeds', 'stone', 'clay', 'iron', 'tools', 'hides', 'wool', 'fodder', 'wheat', 'coal', 'leather', 'cloth', 'fruit', 'brandy', 'beer', 'carts'].filter((r, i) => i < 2 || r === 'tools' || r === 'iron' || s.res[r] >= 1);
  const playing = !intro && !s.over && !s.ask && !age && !menu, ask = s.ask && askOf(s), asking = s.fam.filter((f) => f.want || f.warn).length, warned = s.fam.find((f) => f.warn);
  const open = (t) => { setTab(tab === t ? null : t); setSel(null); setGhost(null); };

  return (
    <div className="app">
      <canvas ref={canvas} className="gl" /><div className="vig" />
      {!intro && <>
        <header className="top">
          <button className="chip date" onClick={() => setMenu(true)} aria-label="Menu"><small>{date.season}, {date.year}</small><b>{date.month}</b><Bar v={date.into} /></button>
          <button className="chip" onClick={() => open('town')}><small>People</small><b>👥 {popOf(s)}<em>/{bedsOf(s)}</em></b></button>
          <button className={'chip' + (months < 1.5 ? ' warn' : '')} onClick={() => open('goods')}><small>Food</small><b>🍲 {n0(food)}</b><small>{months >= 12 ? 'Over a year' : `${months.toFixed(1)} months`}</small></button>
          <button className={'chip wide' + (s.health < 45 ? ' warn' : '')} onClick={() => open('town')}><small>Life</small><b>❤️ {n0(s.quality)}</b><small>Health {n0(s.health)}</small></button>
          <div className="speed" role="group" aria-label="Speed">{[[0, '⏸', 'Pause'], [1, '1×', 'Normal speed'], [2, '2×', 'Double speed'], [4, '4×', 'Fastest']].map(([v, t, l]) => <button key={v} aria-label={l} aria-pressed={spd === v} className={spd === v ? 'on' : ''} onClick={() => setSpd(v)}>{t}</button>)}</div>
        </header>
        <button className="goods" onClick={() => open('goods')} aria-label="Goods in store">{shown.map((r) => <span key={r} title={RES[r].name} className={s.res[r] >= cap - 1 ? 'full' : r === 'tools' && toolFactor(s) < 0.75 ? 'low' : ''}>{RES[r].em}{n0(s.res[r])}</span>)}<span title="Rixdollars">🪙{n0(s.rds)}</span></button>
        {playing && s.crisis && !ghost && !tab && <Danger s={s} S={S} tick={tick} look={() => { const [x, z] = S.danger.spot(); world.current.focus(x, z, 52); }} />}
        {playing && !s.crisis && !ghost && !tab && !selB && <div className="goal">
          {ready ? <><span><small>{s.age === 4 ? 'Everything is in place' : `Ready to become a ${AGES[s.age + 1].name.toLowerCase()}`}</small><b>{s.age === 4 ? 'Declare your town' : AGES[s.age + 1].line}</b></span><button className="go" onClick={() => { if (S.advance()) { setAge(s.won ? 'won' : s.age); } }}>{s.age === 4 ? 'Declare' : 'Advance'}</button></>
            : warned ? <><span><small>Thinking of leaving</small><b>{The(warned)} are unhappy. There is time to change their minds.</b></span><button className="go" onClick={() => open('folk')}>Help them</button></>
            : tip ? <><span><small>Next step</small><b>{tip[1]}</b></span><button className="go" onClick={() => (tip[0] === 'firebreak' ? open('work') : choose(tip[0]))}>{tip[0] === 'firebreak' ? 'Work' : `${BLD[tip[0]].em} Build`}</button></>
              : next && !s.won ? <><span><small>{AGES[s.age].name}: {needs.filter((n) => n.ok).length} of {needs.length} goals met</small><b>{next.text}{next.want > 1 ? ` (${next.have}/${next.want})` : ''}</b></span><button className="ic" onClick={() => open('town')}>Goals</button></> : null}
        </div>}
        <div className="side"><button className="round" aria-label="Zoom in" onClick={() => world.current.zoom(0.75)}>+</button><button className="round" aria-label="Zoom out" onClick={() => world.current.zoom(1.33)}>−</button><button className="round" aria-label="Turn the view" onClick={() => world.current.turn(Math.PI / 4)}>⟳</button><button className="round" aria-label="Back to camp" onClick={() => world.current.resetCam()}>⛺</button></div>

        {tab === 'build' && <section className="sheet"><div className="cats">{CATS.map(([id, em, name]) => <button key={id} className={cat === id ? 'on' : ''} onClick={() => setCat(id)}>{em} {name}</button>)}</div>
          <div className="cards">{cat === 'home' && Object.keys(NEXT_HOME).map((t) => { const l = s.bld.filter((b) => b.type === t && b.prog >= 1); if (!l.length) return null; const can = l.find((b) => !S.whyNotUpgrade(b.uid)), whys = l.map((b) => S.whyNotUpgrade(b.uid)), why = can ? '' : whys.find((w) => w === 'Not enough goods') || whys[0], to = BLD[NEXT_HOME[t]]; return <button key={'up' + t} className={'card' + (can ? '' : ' poor')} disabled={!can} onClick={() => { S.upgrade(can.uid); const [x, z] = centreOf(can); world.current.focus(x, z, 38); flash(`Upgrading a ${BLD[t].name.toLowerCase()}`); tick(); }}><span className="em">⬆️<em>{l.length}</em></span><b>Upgrade a {BLD[t].name.toLowerCase()}</b><span className="bl">Becomes a {to.name.toLowerCase()} on the same spot, for {to.beds} people instead of {BLD[t].beds}.{why && ` ${why}.`}</span><Cost s={s} cost={upgradeCost(t)} /></button>; })}{cat === 'land' && <button className="card" onClick={() => { if (!breakers(s)) for (let i = 0; i < 3; i++) S.assign(BREAK_JOB, 1); if (!breakers(s)) flash('Nobody is free. Take someone off another job first.', 'bad'); setTab('work'); tick(); }}><span className="em">🔥{breakers(s) > 0 && <em>{breakers(s)}</em>}</span><b>Firebreak</b><span className="bl">A ring of bare earth round the village, to stop veld fires. Puts up to 3 free people on it.</span><span className="cost">{n0(S.firebreak.share() * 100)}% cut</span></button>}{Object.entries(BLD).filter(([, b]) => b.cat === cat).map(([id, b]) => { const lock = !S.unlocked(id), n = s.bld.filter((q) => q.type === id).length; return <button key={id} className={'card' + (lock ? ' lock' : canAfford(s, b.cost) ? '' : ' poor')} disabled={lock} onClick={() => choose(id)}><span className="em">{b.em}{n > 0 && <em>{n}</em>}</span><b>{b.name}</b><span className="bl">{b.desc}</span>{lock ? <span className="cost">🔒 {b.age > s.age ? AGES[b.age].name : TECH[b.tech].name}</span> : <Cost s={s} cost={b.cost} />}</button>; })}</div></section>}

        {tab === 'work' && <section className="sheet pad"><h2>Work <small>{freeHands(s)} free hands build and wait for jobs</small></h2><p className="fine">Tools: {toolFactor(s) > 0.95 ? 'everyone has good tools.' : `worn. Work is ${n0((1 - toolFactor(s)) * 100)}% slower.`}</p>
          <Firebreak s={s} S={S} tick={tick} />
          <div className="rows">{s.bld.filter((b) => b.prog >= 1 && BLD[b.type].slots).map((b) => <Jobs key={b.uid} s={s} b={b} S={S} tick={tick} name onName={() => { setTab(null); setSel(b.uid); const [x, z] = centreOf(b); world.current.focus(x, z, 32); }} />)}{!s.bld.some((b) => b.prog >= 1 && BLD[b.type].slots) && <p>No workplaces yet. Build Woodcutters first.</p>}</div></section>}

        {tab === 'learn' && <section className="sheet pad"><h2>Learn <small>{s.study ? `Learning ${TECH[s.study.id].name}` : 'Choose one thing at a time'}</small></h2>{s.study && <Bar v={1 - s.study.left / TECH[s.study.id].time} tone="gold" />}
          <div className="tree">{BRANCH.map(([br, em, name]) => <div key={br}><h3>{em} {name}</h3>{Object.entries(TECH).filter(([, t]) => t.br === br).map(([id, t]) => { const done = has(s, id), now = s.study?.id === id, can = S.canStudy(id), wait = t.age > s.age ? `Needs ${AGES[t.age].name}` : t.req && !has(s, t.req) ? `First learn ${TECH[t.req].name}` : ''; return <button key={id} className={'tech' + (done ? ' done' : now ? ' now' : wait ? ' lock' : can ? '' : ' poor')} disabled={!can} onClick={() => { S.study(id); tick(); }}><b>{done ? '✓ ' : ''}{t.name}</b><span>{t.desc}</span>{!done && (now ? <span className="cost">Learning…</span> : wait ? <span className="cost">🔒 {wait}</span> : <Cost s={s} cost={t.cost} />)}</button>; })}</div>)}</div></section>}

        {tab === 'trade' && <section className="sheet pad"><h2>Trade <small>🪙 {n0(s.rds)} rixdollars</small></h2><div className="cats flat"><button className={who === 'trek' ? 'on' : ''} onClick={() => { setWho('trek'); setFail(''); }}>🛞 Send a wagon</button>{Object.entries(PARTNERS).map(([id, p]) => <button key={id} className={who === id ? 'on' : ''} onClick={() => { setWho(id); setFail(''); }}>{p.em} {p.name}{S.open(id) && <i className="dot" aria-label="here now" />}</button>)}</div>
          {who === 'trek' ? <Journey s={s} S={S} tick={tick} onGone={() => setTab(null)} /> : <>
          <p className="fine">{PARTNERS[who].line} {who !== 'smous' && <>Goodwill: {n0(s.good[who])}.</>} {!S.open(who) && <b className="bad">{who === 'smous' ? 'He is on the road, and comes by every few months. A trading post keeps him here.' : s.age < 1 ? 'You will meet them once you are a farmstead.' : s.good[who] < 20 ? 'They will not trade until goodwill reaches 20. Send a gift.' : 'They are not here now. They visit every few months, and stay longer when goodwill is high.'}</b>}</p>
          {fail && <p className="bad" role="alert">{fail}</p>}
          <div className="trade"><div><h3>You sell</h3>{PARTNERS[who].buys.map((r) => <button key={r} disabled={!S.open(who) || s.res[r] < S.lotOf(r)} onClick={() => { setFail(S.trade(who, r, false)); tick(); }}><span>{RES[r].em} {S.lotOf(r)} {RES[r].name}<small>You have {n0(s.res[r])}</small></span><b className="plus">+{S.price(who, r, false)}</b></button>)}</div>
            <div><h3>You buy</h3>{PARTNERS[who].sells.map((r) => <button key={r} disabled={!S.open(who) || s.rds < S.price(who, r, true)} onClick={() => { setFail(S.trade(who, r, true)); tick(); }}><span>{r === 'cow' ? '🐄 1 Cow' : `${RES[r].em} ${S.lotOf(r)} ${RES[r].name}`}<small>{r === 'cow' ? 'Joins your kraal' : `You have ${n0(s.res[r])}`}</small></span><b>−{S.price(who, r, true)}</b></button>)}
              {who !== 'smous' && s.age >= 1 && <button onClick={() => { setFail(S.gift(who)); tick(); }}><span>🎁 Send a gift of food<small>Costs 12 food, raises goodwill</small></span></button>}</div></div></>}</section>}

        {tab === 'folk' && <Folk s={s} S={S} tick={tick} flash={flash} />}
        {tab === 'town' && <Town s={s} needs={needs} />}
        {tab === 'goods' && <section className="sheet pad"><h2>Stores <small>Room for {cap} of each</small></h2><div className="stock">{Object.entries(RES).filter(([r]) => s.res[r] >= 1 || r === 'timber').map(([r, q]) => <div key={r}><span>{q.em} {q.name}</span><b className={s.res[r] >= cap - 1 ? 'gold' : ''}>{n0(s.res[r])}</b><Bar v={s.res[r] / cap} tone={q.food ? 'green' : ''} /></div>)}</div></section>}

        {selB && !tab && !ghost && <section className="bar"><div className="info"><b>{BLD[selB.type].em} {BLD[selB.type].name}</b><span>{selB.type === 'camp' ? BLD.camp.desc : statusOf(s, selB)}</span></div>
          {selB.prog >= 1 && BLD[selB.type].slots > 0 && <Jobs s={s} b={selB} S={S} tick={tick} />}
          {selB.prog >= 1 && NEXT_HOME[selB.type] && (() => { const to = BLD[NEXT_HOME[selB.type]], why = S.whyNotUpgrade(selB.uid); return <button className="up" disabled={!!why} onClick={() => { const e = S.upgrade(selB.uid); if (e) return flash(e, 'bad'); setSel(null); tick(); }}><span><b>⬆️ Upgrade to a {to.name.toLowerCase()}</b><small>Sleeps {to.beds} instead of {BLD[selB.type].beds}{why && `. ${why}`}</small></span><Cost s={s} cost={upgradeCost(selB.type)} /></button>; })()}
          <div className="btns">{selB.type === 'camp' ? <button className="ic grow" disabled={!s.wagons} onClick={() => { if (bedsOf(s) - 4 < s.ppl.length) return flash('People still sleep in that wagon. Build homes first.', 'bad'); S.salvage(); tick(); }}>Break up a wagon for iron ({s.wagons} left)</button> : <button className="ic no grow" onClick={() => setAsk2(selB.uid)}>{selB.was ? 'Cancel upgrade' : selB.prog < 1 ? 'Cancel building' : 'Take down'}</button>}<button className="ic" onClick={() => setSel(null)}>Close</button></div></section>}

        {ghost && <section className="bar"><div className="info"><b>{BLD[ghost.type].em} {BLD[ghost.type].name}</b><span className={ghost.why ? 'bad' : 'ok'}>{ghost.why || 'Good spot. Drag to move it.'}</span></div><div className="btns"><button className="ic no" onClick={() => setGhost(null)}>Cancel</button><button className="ic" onClick={turn}>⟳ Turn</button><button className="go" disabled={!!ghost.why} onClick={build}>Build here</button></div></section>}

        {!ghost && !selB && <nav className="tabs">{[['build', '🏗️', 'Build'], ['work', '🧑‍🌾', 'Work'], ['learn', '📖', 'Learn'], ['trade', '⚖️', 'Trade'], ['folk', '👪', 'People'], ['town', '🏘️', 'Town']].map(([id, em, name]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => open(id)}><i>{em}{id === 'work' && freeHands(s) > 0 && <em>{freeHands(s)}</em>}{id === 'folk' && asking > 0 && <em>{asking}</em>}{id === 'trade' && s.vis.some((v) => S.open(v.who)) && <em>{s.vis.filter((v) => S.open(v.who)).length}</em>}</i>{name}</button>)}</nav>}
        {fresher && playing && !s.crisis && !tab && !ghost && !selB && <button className="fresh" onClick={update}>✨ A new version is ready. <b>Update now</b></button>}
        {toast && <div key={toast.k} className={'toast ' + toast.tone} role="status">{toast.text}</div>}
      </>}

      {intro && <div className="modal title"><div className="panel intro"><img className="logo" src="./favicon.svg" alt="" /><h1>Uitspan</h1><p className="lead">Three wagons, twelve people, and winter nine months away.</p><p>It is spring, 1850, in the grasslands of the Utrecht district. Build homes, plant maize, tend the herds, and grow a camp into a town.</p>
        <ul className="how"><li><b>Drag</b> to look around, <b>pinch</b> to zoom, <b>twist</b> to turn.</li><li>Tap <b>Build</b>, choose something, and people will put it up.</li><li>Plant in <b>spring</b>, harvest in <b>autumn</b>, and store food and firewood for <b>winter</b>.</li><li>Look after your <b>families</b>, and when danger comes, <b>call people</b> and tap where they should go.</li></ul>
        <div className="btns">{hadSave.current && <button className="go" onClick={() => start(false)}>Continue</button>}<button className={hadSave.current ? 'ic' : 'go'} onClick={() => (hadSave.current && !sure ? setSure(true) : start(true))}>{!hadSave.current ? 'Unyoke the oxen' : sure ? 'Erase saved town?' : 'Start again'}</button></div>
        <button className="ic tune" aria-pressed={music} onClick={toggleMusic}>{music ? '🎵 Music on' : '🔇 Music off'}</button>
        <p className="fine">A story game, not a history lesson. Hlubi, Zulu and other communities lived in and used this region long before the wagons came. Your valley is imagined, and your neighbours are not far away.</p><p className="fine">{version}</p></div></div>}
      {!intro && ask && <div className="modal"><div className="panel" role="dialog" aria-modal="true"><div className="crest">{ask.em}</div><h2>{ask.title}</h2><p>{ask.text}</p>{ask.opts.map((o, i) => <button key={i} className="opt" disabled={!o.ok} onClick={() => { S.answer(i); tick(); }}><b>{o.t}</b><span>{o.d}{!o.ok && ' You do not have enough.'}</span></button>)}</div></div>}
      {age !== null && <div className="modal"><div className="panel intro" role="dialog" aria-modal="true"><div className="crest">{age === 'won' ? '🏛️' : ['⛺', '🛖', '🏠', '⛪', '🏛️'][age]}</div><h2>{age === 'won' ? 'You built a town' : AGES[age].name}</h2><p>{age === 'won' ? `It took until ${date.month} ${date.year}. ${popOf(s)} people call it home. You can keep playing for as long as you like.` : AGES[age].line}</p>{age === 'won' && <Years s={s} />}{age !== 'won' && <p className="fine">New: {Object.values(BLD).filter((b) => b.age === age && b.cat && !b.tech).map((b) => b.name).join(', ')}.</p>}<button className="go full" onClick={() => setAge(null)}>Carry on</button></div></div>}
      {s.over && !intro && <div className="modal"><div className="panel intro" role="dialog" aria-modal="true"><div className="crest">🌾</div><h2>The valley is quiet again</h2><p>{s.over}</p><Years s={s} /><button className="go full" onClick={() => start(true)}>Try again</button></div></div>}
      {ask2 && <div className="modal"><div className="panel" role="dialog" aria-modal="true"><h2>{s.bld.find((b) => b.uid === ask2)?.was ? 'Cancel the upgrade?' : 'Take it down?'}</h2><p>{s.bld.find((b) => b.uid === ask2)?.was ? 'The old home stays, and you get the goods back.' : s.bld.find((b) => b.uid === ask2)?.prog < 1 ? 'You get all the goods back.' : 'You get half the goods back. This cannot be undone.'}</p><div className="btns"><button className="ic grow" onClick={() => setAsk2(null)}>{s.bld.find((b) => b.uid === ask2)?.was ? 'Keep upgrading' : 'Keep it'}</button><button className="go" onClick={() => { S.remove(ask2); setAsk2(null); setSel(null); }}>{s.bld.find((b) => b.uid === ask2)?.was ? 'Cancel upgrade' : 'Take down'}</button></div></div></div>}
      {menu && <div className="modal"><div className="panel" role="dialog" aria-modal="true"><h2>{date.month} {date.year}</h2><div className="log">{s.log.slice(0, 12).map((l) => <p key={l.id} className={l.tone}>{l.text}</p>)}</div>
        <div className="row"><span>Music</span><button className="ic" aria-pressed={music} onClick={toggleMusic}>{music ? 'On' : 'Off'}</button></div>
        <div className="row"><span>Shadows and sharpness</span><button className="ic" onClick={() => { world.current.setQuality(low ? 'high' : 'low'); setLow(!low); }}>{low ? 'Low' : 'High'}</button></div><p className="fine">Your game is saved on this device. {version}.</p>
        <div className="btns"><button className="ic no" onClick={() => { save(s); hadSave.current = true; setMenu(false); setSpd(0); setIntro(true); }}>Title screen</button><button className="go" onClick={() => setMenu(false)}>Back to the valley</button></div></div></div>}
    </div>
  );
}

// The card for a danger: how it is going, and how many people are on it.
function Danger({ s, S, tick, look }) {
  const c = s.crisis, K = CRISIS[c.k], D = S.danger, n = D.called(), sp = D.special(), no = D.refusing(), hurt = s.ppl.filter((p) => p.hurt).length, warn = c.st === 'warn';
  const how = warn ? `Here in about ${Math.ceil(c.left)} seconds` : c.k === 'fire' ? `${Object.keys(c.cells).length} patches burning` : c.k === 'locusts' ? `${n0((c.str / (85 * c.pow)) * 100)}% of the swarm left` : c.k === 'lions' ? `${c.lions.filter((l) => l.st !== 'flee').length} lions, ${c.took} animals taken` : c.t < 58 ? `The water drops in about ${Math.ceil(58 - c.t)} seconds` : 'The water is dropping';
  return <section className={'danger' + (warn ? '' : ' on')} role="region" aria-label={K.name}>
    <div className="dt"><b>{K.em} {K.name}</b><small>{how}</small><button className="ic" onClick={look}>Show me</button></div>
    <p>{n ? K.tap : warn ? K.soon : K.now}</p>
    <div className="dc"><button className="pm" aria-label="Send four back" disabled={!n} onClick={() => { D.release(4); tick(); }}>−</button><b className="num">{n}<small>called</small></b><button className="pm" aria-label="Call four more" onClick={() => { D.call(4); tick(); }}>+</button><button className="go" onClick={() => { D.call(99); tick(); }}>Call everyone</button><button className="ic sp" disabled={!sp.ok} onClick={() => { D.doSpecial(); tick(); }}><b>{sp.t}</b><small>{sp.d}</small></button></div>
    {(no > 0 || hurt > 0) && <p className="fine">{hurt > 0 && `${hurt} injured. `}{no > 0 && `${no} ${no > 1 ? 'people are' : 'person is'} too unhappy with you to help.`}</p>}
  </section>;
}
const Years = ({ s }) => <div className="years">{chapters(s).map((c) => <p key={c.y}><b>{c.y}</b> {c.title}</p>)}</div>;
function Folk({ s, S, tick, flash }) {
  const [view, setView] = useState('fam'), months = (w) => Math.max(0, (w.by - s.t) / MONTH), parts = qualityParts(s), list = s.fam.slice().sort((a, b) => (b.warn ? 1 : 0) - (a.warn ? 1 : 0) || (b.want ? 1 : 0) - (a.want ? 1 : 0) || a.hap - b.hap);
  const copy = async () => { try { await navigator.clipboard.writeText(storyText(s)); flash('Your story is copied.', 'good'); } catch { flash('This browser would not copy it.', 'bad'); } };
  return <section className="sheet pad"><div className="cats flat top0"><button className={view === 'fam' ? 'on' : ''} onClick={() => setView('fam')}>👪 Families</button><button className={view === 'book' ? 'on' : ''} onClick={() => setView('book')}>📜 Chronicle</button></div>
    {view === 'fam' ? <><p className="fine">Happy families work faster. Unhappy ones stay at home when danger comes, and in the end they leave. They always warn you months before.{s.feud && <b className="bad"> {The(famOf(s, s.feud.a))} and {the(famOf(s, s.feud.b))} are not speaking.</b>}</p>
      <button className="ic feast" disabled={!S.folk.canFeast()} onClick={() => { S.folk.feast(); tick(); }}>🎻 Hold a feast for everyone<small>{s.feastAt !== undefined && s.t - s.feastAt < MONTH * 4 ? 'You can hold one every four months' : `Costs ${feastCost(s)} food. Every family is happier`}</small></button>
      <div className="fams">{list.map((f) => { const w = f.want, K = SKILL[f.skill], m = w && months(w), ok = w && w.k === 'give' && s.res[w.r] >= w.n; return <div key={f.id} className="fam"><div className="fh"><b>{K.em} {The(f)}</b><small>{membersOf(s, f.id).length} {membersOf(s, f.id).length > 1 ? 'people' : 'person'}, {mood(f).toLowerCase()}</small></div><Bar v={f.hap / 100} tone={f.hap >= 50 ? 'green' : f.hap >= 30 ? 'gold' : 'red'} /><p><b>{K.name}.</b> {K.d}. <b>{TEMPER[f.tmp].name}.</b> {TEMPER[f.tmp].d}</p>
        {f.hap < 50 && <div className={'why' + (f.warn ? ' bad' : '')}><b>{f.warn ? 'Thinking of leaving. Why:' : 'Why they are unhappy:'}</b>{whyUnhappy(s, f, parts).map((t) => <span key={t}>{t}</span>)}</div>}
        {f.hap < 60 && <button className="ic parcel" disabled={!S.folk.canParcel(f.id)} onClick={() => { S.folk.parcel(f.id); tick(); }}>🧺 {f.fed !== undefined && s.t - f.fed < MONTH * 2 ? 'Food sent' : `Send them ${PARCEL} food`}</button>}
        {w && <div className="want"><span>They ask for {wantText(w)}.<small>{m < 1 ? 'They will not wait much longer' : `They will wait about ${Math.round(m)} ${Math.round(m) > 1 ? 'months' : 'month'}`}</small></span>{w.k === 'give' ? <button className="go" disabled={!ok} onClick={() => { S.folk.give(f.id); tick(); }}>{ok ? 'Give' : `Have ${n0(s.res[w.r])}`}</button> : <small className="gold">Build one</small>}</div>}</div>; })}</div></>
      : <><div className="book">{chapters(s).reverse().map((c) => <div key={c.y}><h3>{c.y}: {c.title}</h3>{c.list.slice().reverse().map((e, i) => <p key={i}><i>{e.em}</i><span><small>{e.month}</small>{e.text}</span></p>)}</div>)}</div><button className="ic" onClick={copy}>Copy the story</button></>}</section>;
}
// The standing job of keeping a ring of bare earth open round the village.
function Firebreak({ s, S, tick }) {
  const n = breakers(s), done = n0(S.firebreak.share() * 100);
  return <div className="brk"><div className="jobs"><span className="who"><b>🔥 Firebreak round the village</b><small>{done >= 100 ? 'The whole ring is open' : `${done}% cut`}{n ? '' : done ? '. Nobody is keeping it open' : '. Nobody is cutting it'}</small></span>
    <button className="pm" aria-label="One fewer on the firebreak" disabled={!n} onClick={() => { S.assign(BREAK_JOB, -1); tick(); }}>−</button><b className="num">{n}/{BREAK_SLOTS}</b><button className="pm" aria-label="One more on the firebreak" disabled={n >= BREAK_SLOTS || !freeHands(s)} onClick={() => { S.assign(BREAK_JOB, 1); tick(); }}>+</button></div>
    <Bar v={done / 100} tone={done > 80 ? 'green' : 'gold'} /><p className="fine">Fires come from June to September, and only a stray spark can cross bare earth. Grass grows back in the rains and the ring moves out as you build, so leave somebody on it. They help with building when it is done.</p></div>;
}
function Jobs({ s, b, S, tick, name, onName }) {
  const n = workersOf(s, b.uid), max = BLD[b.type].slots;
  return <div className="jobs">{name ? <button className="who" onClick={onName}><b>{BLD[b.type].em} {BLD[b.type].name}</b><small>{statusOf(s, b)}</small></button> : <span className="who"><b>Workers</b><small>{freeHands(s)} free hands</small></span>}
    <button className="pm" aria-label="One fewer worker" disabled={!n} onClick={() => { S.assign(b.uid, -1); tick(); }}>−</button><b className="num">{n}/{max}</b><button className="pm" aria-label="One more worker" disabled={n >= max || !freeHands(s)} onClick={() => { S.assign(b.uid, 1); tick(); }}>+</button></div>;
}
// Load a wagon for town, and choose what it should bring home.
function Journey({ s, S, tick, onGone }) {
  const [town, setTown] = useState('pmb'), [load, setLoad] = useState({}), [shop, setShop] = useState({}), [fail, setFail] = useState('');
  const T = TOWNS[town], q = quote(town, load, shop), why = S.whyNotSend(town, load, shop), net = q.earn - q.cost;
  const change = (o, set, r, d, most) => { const n = Math.max(0, Math.min(most, (o[r] || 0) + d)), c = { ...o, [r]: n }; if (!n) delete c[r]; if (unitsOf(c) <= WAGON_LOAD) set(c); setFail(''); };
  const row = (r, o, set, buying) => { const have = Math.floor(s.res[r] / LOT) * LOT, most = buying ? WAGON_LOAD : have, n = o[r] || 0; return <div key={r} className="jobs"><span className="who"><b>{RES[r].em} {RES[r].name}</b><small>{townPrice(town, r, buying)} 🪙 for {LOT}, you have {n0(s.res[r])}</small></span>
    <button className="pm" aria-label={`Less ${RES[r].name}`} disabled={!n} onClick={() => change(o, set, r, -LOT, most)}>−</button><b className="num">{n}</b><button className="pm" aria-label={`More ${RES[r].name}`} disabled={n + LOT > most || unitsOf(o) + LOT > WAGON_LOAD} onClick={() => change(o, set, r, LOT, most)}>+</button></div>; };
  return <>
    {s.treks.map((t) => { const m = t.left / MONTH; return <div key={t.id} className="trek"><b>🐂 {t.crew.map((p) => p.nm).join(' and ')}: {TOWNS[t.town].name}</b><small>{t.st === 'in' ? 'Coming down the road to camp' : t.st === 'out' ? 'Setting off' : `${t.sold ? 'On the way home' : 'On the way there'}, back in about ${m < 1 ? 'a few weeks' : m < 1.5 ? 'a month' : `${Math.round(m)} months`}`}</small><Bar v={t.st === 'in' ? 1 : 1 - t.left / t.total} tone="gold" /></div>; })}
    <div className="towns">{Object.entries(TOWNS).map(([id, o]) => <button key={id} disabled={o.age > s.age} aria-pressed={town === id} className={town === id ? 'on' : ''} onClick={() => { setTown(id); setFail(''); }}><b>{o.em} {o.name}</b><small>{o.age > s.age ? `🔒 Needs ${AGES[o.age].name}` : `About ${o.months} months there and back`}</small></button>)}</div>
    <p className="fine">{T.line} The wagon takes {CREW} people. {s.res.carts >= 1 ? 'A new wagon will go.' : `One of your ${s.wagons} camp wagons will go, so 4 fewer people can sleep there until it is back.`}</p>
    <div className="trade"><div><h3>Load to sell <small>{q.out}/{WAGON_LOAD}</small></h3>{T.buys.filter((r) => s.res[r] >= LOT || load[r]).map((r) => row(r, load, setLoad, false))}{!T.buys.some((r) => s.res[r] >= LOT || load[r]) && <p className="fine">Nothing in store that they want. They buy {T.buys.map((r) => RES[r].name.toLowerCase()).join(', ')}.</p>}</div>
      <div><h3>Bring back <small>{q.back}/{WAGON_LOAD}</small></h3>{T.sells.map((r) => row(r, shop, setShop, true))}</div></div>
    <div className="send"><span><b>{net >= 0 ? `Should bring home ${net} 🪙` : `Costs ${-net} 🪙, sent with the crew`}</b><small className={why ? 'bad' : ''}>{fail || why || 'Prices and the road can both surprise you.'}</small></span><button className="go" disabled={!!why} onClick={() => { const e = S.send(town, load, shop); if (e) return setFail(e); tick(); onGone(); }}>Send wagon</button></div>
  </>;
}
function Town({ s, needs }) {
  const q = qualityParts(s), P = [['food', '🍲 Food variety', 'Eat five kinds of food'], ['homes', '🏠 Homes', 'Better houses, close to water'], ['clothes', '🧵 Clothes', 'Leather and cloth'], ['faith', '⛪ Faith and learning', 'Readings, a church, a school'], ['leisure', '🍺 Leisure', 'Nagmaal, brandy, beer, coffee, a market']];
  return <section className="sheet pad"><h2>{AGES[s.age].name} <small>{AGES[s.age].line}</small></h2><ol className="ages">{AGES.map((a, i) => <li key={a.name} className={i < s.age ? 'past' : i === s.age ? 'on' : ''}>{a.name}</li>)}</ol>
    <div className="two"><div><h3>{s.age < 4 ? `To become a ${AGES[s.age + 1].name.toLowerCase()}` : 'To be declared a town'}</h3>{needs.map((n) => <div key={n.k} className={'need' + (n.ok ? ' ok' : '')}><span>{n.ok ? '✓' : '○'} {n.text}</span><b>{Math.min(n.have, n.want)}/{n.want}</b></div>)}</div>
      <div><h3>Quality of life: {n0(s.quality)}</h3>{P.map(([k, name, tip]) => <div key={k} className="life"><span>{name}<small>{tip}</small></span><Bar v={q[k]} tone={q[k] > 0.66 ? 'green' : q[k] > 0.33 ? 'gold' : 'red'} /></div>)}</div></div></section>;
}
