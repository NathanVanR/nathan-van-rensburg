import { useEffect, useReducer, useRef, useState } from 'react';
import { createWorld } from './three/world.js';
import { createMusic } from './audio/music.js';
import { quote, townPrice, unitsOf, CREW } from './engine/road.js';
import { createSim, newGame, popOf, dateOf, foodOf, bedsOf, capOf, freeHands, workersOf, needsOf, qualityParts, canAfford, centreOf, dims, toolFactor, watered, monthOf, ASK, has } from './engine/sim.js';
import { RES, AGES, BLD, CATS, TECH, BRANCH, PARTNERS, TOWNS, WAGON_LOAD, LOT, MONTH, CROP, MONTHS } from './engine/data.js';
import { cellAt, N, NODE_NAME } from './engine/map.js';
import { findSpot } from './engine/bot.js';

const KEY = 'uitspan.save';
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 && !s.over ? s : null; } catch { return null; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play without saving */ } };
const MUSIC = 'uitspan.music', wantsMusic = () => { try { return localStorage.getItem(MUSIC) !== 'off'; } catch { return true; } };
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
  if (s.age === 1 && !n('forge')) return ['forge', 'Build a Field forge. Tools wear out, and worn tools slow everyone.'];
  return null;
}
const statusOf = (s, b) => {
  const B = BLD[b.type]; if (b.prog < 1) return `Being built: ${n0(b.prog * 100)}%`;
  if (B.kind === 'field') { const C = CROP[B.crop]; if (b.stage === 'fallow') return b.p > 0 ? `Planting: ${n0(b.p * 100)}%` : b.why || `Plant from ${MONTHS[C.from]} to ${MONTHS[C.to]}`; if (b.stage === 'grow') return b.rest ? 'Resting until next season' : `Growing: ${n0(b.p * 100)}%${b.dmg ? `, ${n0(b.dmg * 100)}% damaged` : ''}`; return `Ready: ${n0(b.left)} left to harvest`; }
  if (B.kind === 'herd') return `${n0(b.n)} of ${B.cap} animals${b.why ? `. ${b.why}` : ''}`;
  if (B.beds) return `Sleeps ${B.beds}. ${watered(s, b) ? 'Has clean water.' : 'Far from water: build a well nearby.'}`;
  if (B.slots) return workersOf(s, b.uid) ? b.why || 'Working' : 'Nobody works here yet';
  return 'In use';
};

export default function App() {
  const canvas = useRef(null), world = useRef(null), sim = useRef(null), speed = useRef(0), ghostRef = useRef(null), selRef = useRef(null);
  const [, tick] = useReducer((x) => x + 1, 0);
  const [tab, setTab] = useState(null), [cat, setCat] = useState('home'), [ghost, setGhost_] = useState(null), [sel, setSel_] = useState(null), [spd, setSpd_] = useState(1), [intro, setIntro] = useState(true), [toast, setToast] = useState(null), [who, setWho] = useState('smous'), [menu, setMenu] = useState(false), [age, setAge] = useState(null), [fail, setFail] = useState(''), [low, setLow] = useState(false), [ask2, setAsk2] = useState(null), [sure, setSure] = useState(false), [music, setMusic] = useState(wantsMusic), band = useRef(null);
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
      const [i, j] = cellAt(x, z), uid = sim.current.occupied(i, j); setTab(null);
      if (uid) return setSel(uid); setSel(null);
      const guest = world.current.traderAt(x, z); if (guest) { setWho(guest); setFail(''); return setTab('trade'); }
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
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4200); return () => clearTimeout(t); }, [toast]);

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
  const playing = !intro && !s.over && !s.ask && !age && !menu;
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
        {playing && !ghost && !tab && !selB && <div className="goal">
          {ready ? <><span><small>{s.age === 4 ? 'Everything is in place' : `Ready to become a ${AGES[s.age + 1].name.toLowerCase()}`}</small><b>{s.age === 4 ? 'Declare your town' : AGES[s.age + 1].line}</b></span><button className="go" onClick={() => { if (S.advance()) { setAge(s.won ? 'won' : s.age); } }}>{s.age === 4 ? 'Declare' : 'Advance'}</button></>
            : tip ? <><span><small>Next step</small><b>{tip[1]}</b></span><button className="go" onClick={() => choose(tip[0])}>{BLD[tip[0]].em} Build</button></>
              : next && !s.won ? <><span><small>{AGES[s.age].name}: {needs.filter((n) => n.ok).length} of {needs.length} goals met</small><b>{next.text}{next.want > 1 ? ` (${next.have}/${next.want})` : ''}</b></span><button className="ic" onClick={() => open('town')}>Goals</button></> : null}
        </div>}
        <div className="side"><button className="round" aria-label="Zoom in" onClick={() => world.current.zoom(0.75)}>+</button><button className="round" aria-label="Zoom out" onClick={() => world.current.zoom(1.33)}>−</button><button className="round" aria-label="Turn the view" onClick={() => world.current.turn(Math.PI / 4)}>⟳</button><button className="round" aria-label="Back to camp" onClick={() => world.current.resetCam()}>⛺</button></div>

        {tab === 'build' && <section className="sheet"><div className="cats">{CATS.map(([id, em, name]) => <button key={id} className={cat === id ? 'on' : ''} onClick={() => setCat(id)}>{em} {name}</button>)}</div>
          <div className="cards">{Object.entries(BLD).filter(([, b]) => b.cat === cat).map(([id, b]) => { const lock = !S.unlocked(id), n = s.bld.filter((q) => q.type === id).length; return <button key={id} className={'card' + (lock ? ' lock' : canAfford(s, b.cost) ? '' : ' poor')} disabled={lock} onClick={() => choose(id)}><span className="em">{b.em}{n > 0 && <em>{n}</em>}</span><b>{b.name}</b><span className="bl">{b.desc}</span>{lock ? <span className="cost">🔒 {b.age > s.age ? AGES[b.age].name : TECH[b.tech].name}</span> : <Cost s={s} cost={b.cost} />}</button>; })}</div></section>}

        {tab === 'work' && <section className="sheet pad"><h2>Work <small>{freeHands(s)} free hands build and wait for jobs</small></h2><p className="fine">Tools: {toolFactor(s) > 0.95 ? 'everyone has good tools.' : `worn. Work is ${n0((1 - toolFactor(s)) * 100)}% slower.`}</p>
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

        {tab === 'town' && <Town s={s} needs={needs} />}
        {tab === 'goods' && <section className="sheet pad"><h2>Stores <small>Room for {cap} of each</small></h2><div className="stock">{Object.entries(RES).filter(([r]) => s.res[r] >= 1 || r === 'timber').map(([r, q]) => <div key={r}><span>{q.em} {q.name}</span><b className={s.res[r] >= cap - 1 ? 'gold' : ''}>{n0(s.res[r])}</b><Bar v={s.res[r] / cap} tone={q.food ? 'green' : ''} /></div>)}</div></section>}

        {selB && !tab && !ghost && <section className="bar"><div className="info"><b>{BLD[selB.type].em} {BLD[selB.type].name}</b><span>{selB.type === 'camp' ? BLD.camp.desc : statusOf(s, selB)}</span></div>
          {selB.prog >= 1 && BLD[selB.type].slots > 0 && <Jobs s={s} b={selB} S={S} tick={tick} />}
          <div className="btns">{selB.type === 'camp' ? <button className="ic grow" disabled={!s.wagons} onClick={() => { if (bedsOf(s) - 4 < s.ppl.length) return flash('People still sleep in that wagon. Build homes first.', 'bad'); S.salvage(); tick(); }}>Break up a wagon for iron ({s.wagons} left)</button> : <button className="ic no grow" onClick={() => setAsk2(selB.uid)}>{selB.prog < 1 ? 'Cancel building' : 'Take down'}</button>}<button className="ic" onClick={() => setSel(null)}>Close</button></div></section>}

        {ghost && <section className="bar"><div className="info"><b>{BLD[ghost.type].em} {BLD[ghost.type].name}</b><span className={ghost.why ? 'bad' : 'ok'}>{ghost.why || 'Good spot. Drag to move it.'}</span></div><div className="btns"><button className="ic no" onClick={() => setGhost(null)}>Cancel</button><button className="ic" onClick={turn}>⟳ Turn</button><button className="go" disabled={!!ghost.why} onClick={build}>Build here</button></div></section>}

        {!ghost && !selB && <nav className="tabs">{[['build', '🏗️', 'Build'], ['work', '🧑‍🌾', 'Work'], ['learn', '📖', 'Learn'], ['trade', '⚖️', 'Trade'], ['town', '🏘️', 'Town']].map(([id, em, name]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => open(id)}><i>{em}{id === 'work' && freeHands(s) > 0 && <em>{freeHands(s)}</em>}{id === 'trade' && s.vis.some((v) => S.open(v.who)) && <em>{s.vis.filter((v) => S.open(v.who)).length}</em>}</i>{name}</button>)}</nav>}
        {toast && <div key={toast.k} className={'toast ' + toast.tone} role="status">{toast.text}</div>}
      </>}

      {intro && <div className="modal title"><div className="panel intro"><img className="logo" src="./favicon.svg" alt="" /><h1>Uitspan</h1><p className="lead">Three wagons, twelve people, and winter nine months away.</p><p>It is spring, 1850, in the grasslands of the Utrecht district. Build homes, plant maize, tend the herds, and grow a camp into a town.</p>
        <ul className="how"><li><b>Drag</b> to look around, <b>pinch</b> to zoom, <b>twist</b> to turn.</li><li>Tap <b>Build</b>, choose something, and people will put it up.</li><li>Plant in <b>spring</b>, harvest in <b>autumn</b>, and store food and firewood for <b>winter</b>.</li></ul>
        <div className="btns">{hadSave.current && <button className="go" onClick={() => start(false)}>Continue</button>}<button className={hadSave.current ? 'ic' : 'go'} onClick={() => (hadSave.current && !sure ? setSure(true) : start(true))}>{!hadSave.current ? 'Unyoke the oxen' : sure ? 'Erase saved town?' : 'Start again'}</button></div>
        <button className="ic tune" aria-pressed={music} onClick={toggleMusic}>{music ? '🎵 Music on' : '🔇 Music off'}</button>
        <p className="fine">A story game, not a history lesson. Hlubi, Zulu and other communities lived in and used this region long before the wagons came. Your valley is imagined, and your neighbours are not far away.</p></div></div>}
      {!intro && s.ask && <div className="modal"><div className="panel" role="dialog" aria-modal="true"><div className="crest">{ASK[s.ask].em}</div><h2>{ASK[s.ask].title}</h2><p>{ASK[s.ask].text}</p>{ASK[s.ask].opts.map((o, i) => <button key={i} className="opt" onClick={() => { S.answer(i); tick(); }}><b>{o.t}</b><span>{o.d}</span></button>)}</div></div>}
      {age !== null && <div className="modal"><div className="panel intro" role="dialog" aria-modal="true"><div className="crest">{age === 'won' ? '🏛️' : ['⛺', '🛖', '🏠', '⛪', '🏛️'][age]}</div><h2>{age === 'won' ? 'You built a town' : AGES[age].name}</h2><p>{age === 'won' ? `It took until ${date.month} ${date.year}. ${popOf(s)} people call it home. You can keep playing for as long as you like.` : AGES[age].line}</p>{age !== 'won' && <p className="fine">New: {Object.values(BLD).filter((b) => b.age === age && b.cat && !b.tech).map((b) => b.name).join(', ')}.</p>}<button className="go full" onClick={() => setAge(null)}>Carry on</button></div></div>}
      {s.over && !intro && <div className="modal"><div className="panel intro" role="dialog" aria-modal="true"><div className="crest">🌾</div><h2>The valley is quiet again</h2><p>{s.over}</p><button className="go full" onClick={() => start(true)}>Try again</button></div></div>}
      {ask2 && <div className="modal"><div className="panel" role="dialog" aria-modal="true"><h2>Take it down?</h2><p>{s.bld.find((b) => b.uid === ask2)?.prog < 1 ? 'You get all the goods back.' : 'You get half the goods back. This cannot be undone.'}</p><div className="btns"><button className="ic grow" onClick={() => setAsk2(null)}>Keep it</button><button className="go" onClick={() => { S.remove(ask2); setAsk2(null); setSel(null); }}>Take down</button></div></div></div>}
      {menu && <div className="modal"><div className="panel" role="dialog" aria-modal="true"><h2>{date.month} {date.year}</h2><div className="log">{s.log.slice(0, 12).map((l) => <p key={l.id} className={l.tone}>{l.text}</p>)}</div>
        <div className="row"><span>Music</span><button className="ic" aria-pressed={music} onClick={toggleMusic}>{music ? 'On' : 'Off'}</button></div>
        <div className="row"><span>Shadows and sharpness</span><button className="ic" onClick={() => { world.current.setQuality(low ? 'high' : 'low'); setLow(!low); }}>{low ? 'Low' : 'High'}</button></div><p className="fine">Your game is saved on this device.</p>
        <div className="btns"><button className="ic no" onClick={() => { save(s); hadSave.current = true; setMenu(false); setSpd(0); setIntro(true); }}>Title screen</button><button className="go" onClick={() => setMenu(false)}>Back to the valley</button></div></div></div>}
    </div>
  );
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
