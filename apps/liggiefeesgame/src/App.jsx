import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { makeSite } from './engine/map.js';
import { CATEGORIES, ITEMS, ITEM } from './engine/catalog.js';
import { newGame, place, sell, reposition, canPlace, cash, evaluate, anchorAt, centreOf, money, stars, serialize, deserialize, fitToMap, BUDGETS, REFUND, NIGHTS } from './engine/game.js';
import { blockedBy, pathLength } from './engine/path.js';
import { STEPS, advance } from './engine/tutorial.js';
import { createWorld } from './three/world.js';

const SAVE = 'liggiefees-v1', SEEN = 'liggiefees-seen';
const SHARE_URL = 'https://natevr.net/liggiefeesgame/';

function load() { try { return deserialize(localStorage.getItem(SAVE)); } catch { return null; } }
const Stars = ({ v }) => <span className="stars" aria-label={`${v} out of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={v >= i ? 'on' : v >= i - 0.5 ? 'half' : ''}>★</i>)}</span>;

export default function App() {
  const site = useMemo(() => makeSite(), []);
  const canvasRef = useRef(null), worldRef = useRef(null);
  const [game, setGame] = useState(() => { const s = load(); return s ? fitToMap(site, s) : newGame('real'); });
  const [mode, setMode] = useState('build');
  const [sheet, setSheet] = useState(false), [cat, setCat] = useState('lights');
  const [placing, setPlacing] = useState(null); // { type, ix, iz, rot, moving?: uid }
  const [selected, setSelected] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const drawingRef = useRef(drawing); drawingRef.current = drawing;
  const [panel, setPanel] = useState(null); // 'score' | 'settings'
  const [intro, setIntro] = useState(() => !localStorage.getItem(SEEN));
  const [toast, setToast] = useState('');
  const [stop, setStop] = useState('');
  const [paused, setPaused] = useState(false);
  const [fw, setFw] = useState(true), [q, setQ] = useState('');
  const [ready, setReady] = useState(false);
  const [tut, setTut] = useState(null); // { step, base } while the tutorial is showing
  const gameRef = useRef(game), placingRef = useRef(placing); gameRef.current = game; placingRef.current = placing;
  const say = useCallback((t) => { setToast(t); clearTimeout(say.t); say.t = setTimeout(() => setToast(''), 2600); }, []);

  const ev = useMemo(() => evaluate(game), [game]);

  useEffect(() => {
    if (!tut) return;
    const step = advance(tut.step, { placing: !!placing, items: game.items.length, drawing, points: (game.path || []).length, walking: mode === 'walk' }, tut.base);
    if (step !== tut.step) setTut({ ...tut, step });
  }, [tut, placing, game, drawing, mode]);

  /* ---- world ---- */
  useEffect(() => {
    const w = createWorld(canvasRef.current, site, {
      onTap: ({ x, z, uid }) => {
        if (drawingRef.current) {
          const g = gameRef.current, path = g.path || [], why = blockedBy(path[path.length - 1] || [x, z], [x, z]);
          if (why) say(why); else setGame({ ...g, path: [...path, [x, z]] });
          return;
        }
        const p = placingRef.current;
        if (p) { const [ix, iz] = anchorAt(site, p.type, x, z, p.rot); setPlacing({ ...p, ix, iz }); return; }
        setSelected(uid); setSheet(false);
      },
      onGhostDrag: (x, z) => { const p = placingRef.current; if (!p) return; const [ix, iz] = anchorAt(site, p.type, x, z, p.rot); if (ix !== p.ix || iz !== p.iz) setPlacing({ ...p, ix, iz }); },
      onStop: (name) => setStop(name),
    });
    worldRef.current = w; if (import.meta.env.DEV) window.__lf = { w, site, setGame, place, anchorAt, canPlace, ITEMS, centreOf, get state() { return gameRef.current; } }; setQ(w.quality); w.syncItems(gameRef.current); setReady(true);
    const t = setTimeout(() => { const el = document.getElementById('boot'); if (el) el.classList.add('gone'); }, 600);
    return () => { clearTimeout(t); w.dispose(); };
  }, [site]);
  useEffect(() => { worldRef.current?.syncItems(game); try { localStorage.setItem(SAVE, serialize(game)); } catch { /* storage full or blocked */ } }, [game, ready]);
  useEffect(() => { worldRef.current?.setSelected(selected); }, [selected, game]);
  useEffect(() => { worldRef.current?.setPath(game.path || []); }, [game.path, ready]);
  const ghostInfo = useMemo(() => {
    if (!placing) return null;
    const c = canPlace(site, game, placing.type, placing.ix, placing.iz, placing.rot, placing.moving || null);
    const afford = placing.moving ? true : cash(game) >= ITEM[placing.type].cost;
    return { ...c, ok: c.ok && afford, why: !c.ok ? c.why : !afford ? 'Not enough budget' : '' };
  }, [placing, game, site]);
  useEffect(() => { worldRef.current?.setGhost(placing ? { ...placing, ok: ghostInfo?.ok } : null); }, [placing, ghostInfo, ready]);
  useEffect(() => { worldRef.current?.setMode(mode); setPaused(false); }, [mode]);
  useEffect(() => { worldRef.current?.setPaused(paused); }, [paused]);

  /* ---- actions ---- */
  const startPlacing = (type) => {
    const rot = 0, t = worldRef.current.camTarget; let [ix, iz] = anchorAt(site, type, t.x, t.z, rot);
    for (let r = 0; r < 30; r++) { let hit = false; for (let dj = -r; dj <= r && !hit; dj++) for (let di = -r; di <= r && !hit; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; if (canPlace(site, game, type, ix + di, iz + dj, rot).ok) { ix += di; iz += dj; hit = true; } } if (hit) break; }
    setSelected(null); setSheet(false); setPlacing({ type, ix, iz, rot }); worldRef.current.focus(centreOf(site, type, ix, iz, rot)[0], centreOf(site, type, ix, iz, rot)[1], Math.min(120, worldRef.current.camTarget.dist));
  };
  const rotate = () => { const p = placing; const [cx, cz] = centreOf(site, p.type, p.ix, p.iz, p.rot), rot = (p.rot + 0.5) % 4, [ix, iz] = anchorAt(site, p.type, cx, cz, rot); setPlacing({ ...p, rot, ix, iz }); };
  const confirm = () => {
    const p = placing; if (!ghostInfo?.ok) { say(ghostInfo?.why || 'Cannot build here'); return; }
    if (p.moving) { const r = reposition(site, game, p.moving, p.ix, p.iz, p.rot); if (r.ok) { setGame(r.state); setPlacing(null); setSelected(p.moving); say('Moved'); } return; }
    const r = place(site, game, p.type, p.ix, p.iz, p.rot); if (!r.ok) { say(r.why); return; }
    setGame(r.state); say(`${ITEM[p.type].name} built`);
    const step = ITEM[p.type].w + 1, a = p.rot * Math.PI / 2; // nudge the next one alongside, along the item's own width
    let [ix, iz] = p.rot % 1 ? [p.ix + Math.round(Math.cos(a) * step), p.iz - Math.round(Math.sin(a) * step)] : [p.ix + (p.rot % 2 ? 0 : step), p.iz + (p.rot % 2 ? step : 0)];
    for (let rr = 0; rr < 12; rr++) { let hit = false; for (let dj = -rr; dj <= rr && !hit; dj++) for (let di = -rr; di <= rr && !hit; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== rr) continue; if (canPlace(site, r.state, p.type, ix + di, iz + dj, p.rot).ok) { ix += di; iz += dj; hit = true; } } if (hit) break; }
    setPlacing({ type: p.type, ix, iz, rot: p.rot });
  };
  const sellSel = () => { const it = game.items.find((i) => i.uid === selected); if (!it) return; setGame(sell(game, selected)); say(`Sold for ${money(Math.round(ITEM[it.type].cost * REFUND))}`); setSelected(null); };
  const moveSel = () => { const it = game.items.find((i) => i.uid === selected); if (!it) return; setPlacing({ type: it.type, ix: it.ix, iz: it.iz, rot: it.rot, moving: it.uid }); };
  const reset = (m) => { setGame(newGame(m)); setPlacing(null); setSelected(null); setPanel(null); say('Fresh start'); };
  const share = async () => {
    const e = evaluate(game), text = `I built a LIGGIEfees with ${game.items.length} attractions. ${stars(e.rating)} stars, about ${money(Math.max(0, e.net))} raised for charity (just for fun). Build yours:`;
    try {
      const blob = await worldRef.current.capture(), file = blob && new File([blob], 'my-liggiefees.png', { type: 'image/png' });
      if (navigator.canShare && file && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, url: SHARE_URL }); return; }
      if (navigator.share) { await navigator.share({ text, url: SHARE_URL }); return; }
      if (blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-liggiefees.png'; a.click(); }
      await navigator.clipboard?.writeText(`${text} ${SHARE_URL}`); say('Picture saved, link copied');
    } catch (err) { if (err?.name !== 'AbortError') say('Could not share from here'); }
  };
  const startWalk = () => { setDrawing(false); setPlacing(null); setSelected(null); setSheet(false); setPanel(null); setStop(''); setMode('walk'); };
  const stopWalk = () => setMode('build');

  const path = game.path || [];
  const startDrawing = () => { setPlacing(null); setSelected(null); setSheet(false); setDrawing(true); };
  const undoPoint = () => setGame({ ...game, path: path.slice(0, -1) });
  const clearPath = () => setGame({ ...game, path: [] });

  const selItem = game.items.find((i) => i.uid === selected);
  const list = ITEMS.filter((i) => i.cat === cat);

  return (
    <div className={`app ${mode} ${tut ? 'tut' : ''}`}>
      <canvas ref={canvasRef} className="gl" />
      <div id="boot" className="boot"><div><b>LIGGIEfees</b><span>Lighting the lights…</span></div></div>

      {mode === 'build' && (
        <>
          <header className="top">
            <button className="chip big" onClick={() => setPanel('score')} aria-label="Open the score">
              <small>Budget left</small><b>{money(cash(game))}</b>
            </button>
            <button className="chip mid" onClick={() => setPanel('score')}>
              <Stars v={stars(ev.rating)} /><small>{ev.guests.toLocaleString('en-ZA')} guests a night</small>
            </button>
            <button className="chip small" onClick={() => setPanel('settings')} aria-label="Settings">⚙</button>
          </header>
          <div className="side">
            <button className="round" onClick={() => worldRef.current.zoom(0.7)} aria-label="Zoom in">＋</button>
            <button className="round" onClick={() => worldRef.current.zoom(1.4)} aria-label="Zoom out">－</button>
            <button className="round" onClick={() => worldRef.current.turn(Math.PI / 4)} aria-label="Turn the map">⟳</button>
            <button className="round" onClick={() => worldRef.current.home()} aria-label="Whole property">⌂</button>
          </div>
        </>
      )}

      {mode === 'build' && placing && (
        <div className="bar place">
          <div className="info"><b>{ITEM[placing.type].icon} {ITEM[placing.type].name}</b>
            <span className={ghostInfo?.ok ? 'ok' : 'bad'}>{ghostInfo?.ok ? (placing.moving ? 'Tap or drag to move it' : 'Tap or drag to position it') : ghostInfo?.why}</span></div>
          <div className="btns">
            <button className="ic" onClick={rotate} aria-label="Rotate">⟲</button>
            <button className="ic no" onClick={() => setPlacing(null)} aria-label="Cancel">✕</button>
            <button className="go" onClick={confirm} disabled={!ghostInfo?.ok}>{placing.moving ? '✓ Move here' : `✓ Build ${money(ITEM[placing.type].cost)}`}</button>
          </div>
        </div>
      )}

      {mode === 'build' && !placing && selItem && (
        <div className="bar place">
          <div className="info"><b>{ITEM[selItem.type].icon} {ITEM[selItem.type].name}</b><span>{ITEM[selItem.type].blurb}</span></div>
          <div className="btns"><button className="ic" onClick={moveSel}>Move</button><button className="ic" onClick={() => { const [cx, cz] = centreOf(site, selItem.type, selItem.ix, selItem.iz, selItem.rot), rot = (selItem.rot + 0.5) % 4, [ix, iz] = anchorAt(site, selItem.type, cx, cz, rot), r = reposition(site, game, selItem.uid, ix, iz, rot); r.ok ? setGame(r.state) : say(r.why); }}>Turn</button>
            <button className="ic no" onClick={sellSel}>Sell +{money(Math.round(ITEM[selItem.type].cost * REFUND))}</button><button className="ic" onClick={() => setSelected(null)} aria-label="Done">✕</button></div>
        </div>
      )}

      {mode === 'build' && drawing && (
        <div className="bar">
          <div className="info"><b>👣 Your walking path</b>
            <span>{path.length === 0 ? 'Tap where the walk should start. Outside the gate works too' : path.length === 1 ? 'Tap the next spot to draw the line' : `${Math.round(pathLength(path))} m long. Tap to carry on`}</span></div>
          <div className="btns">
            <button className="ic" onClick={undoPoint} disabled={!path.length}>Undo</button>
            <button className="ic no" onClick={clearPath} disabled={!path.length}>Clear</button>
            <button className="ic" onClick={() => setDrawing(false)}>Done</button>
            <button className="go" onClick={startWalk} disabled={path.length < 2}>🚶 Walk it</button>
          </div>
        </div>
      )}

      {mode === 'build' && !drawing && !placing && !selItem && (
        <nav className="tabs">
          <button className={sheet ? 'on' : ''} onClick={() => setSheet(!sheet)}><i>🛠</i>Build</button>
          <button onClick={startDrawing}><i>👣</i>Path</button>
          <button onClick={startWalk}><i>🚶</i>Walk it</button>
          <button onClick={() => setPanel('score')}><i>📈</i>Score</button>
          <button onClick={share}><i>📤</i>Share</button>
        </nav>
      )}

      {mode === 'build' && sheet && !placing && (
        <section className="sheet">
          <div className="cats">{CATEGORIES.map((c) => <button key={c.id} className={c.id === cat ? 'on' : ''} onClick={() => setCat(c.id)}><i>{c.icon}</i>{c.name}</button>)}</div>
          <div className="cards">
            {list.map((it) => { const poor = cash(game) < it.cost; return (
              <button key={it.id} className={`card ${poor ? 'poor' : ''}`} onClick={() => startPlacing(it.id)}>
                <span className="em">{it.icon}</span><span className="nm">{it.name}</span><span className="bl">{it.blurb}</span>
                <span className="pr">{money(it.cost)}{it.dream ? <em>dream</em> : null}</span>
              </button>); })}
          </div>
        </section>
      )}

      {mode === 'walk' && (
        <>
          <div className="walk-top"><div className="chip"><small>Now passing</small><b>{stop || 'Welcome to LIGGIEfees'}</b></div><Raised night={ev.night} paused={paused} /></div>
          <div className="walk-bot"><button className="ic" onClick={() => setPaused(!paused)} aria-pressed={paused}>{paused ? '▶ Play' : '⏸ Pause'}</button><button className="go" onClick={stopWalk}>■ Back to building</button><button className="ic" onClick={share}>📤</button></div>
        </>
      )}

      {tut && STEPS[tut.step] && (
        <div className="coach" role="status">
          <small>Tutorial {tut.step + 1} of {STEPS.length}</small>
          <b>{STEPS[tut.step].title}</b>
          <span>{STEPS[tut.step].text}</span>
          <button className="ic" onClick={() => setTut(null)}>{tut.step === STEPS.length - 1 ? 'Done' : 'Skip'}</button>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}

      {panel === 'score' && <Score ev={ev} game={game} onClose={() => setPanel(null)} onWalk={startWalk} onShare={share} />}
      {panel === 'settings' && (
        <Modal onClose={() => setPanel(null)} title="Settings">
          <div className="row"><span>Picture quality</span><div className="seg">{['low', 'med', 'high'].map((k) => <button key={k} className={q === k ? 'on' : ''} onClick={() => { worldRef.current.setQuality(k); setQ(k); }}>{k}</button>)}</div></div>
          <div className="row"><span>Fireworks</span><div className="seg"><button className={fw ? 'on' : ''} onClick={() => { setFw(true); worldRef.current.setFireworks(true); }}>on</button><button className={!fw ? 'on' : ''} onClick={() => { setFw(false); worldRef.current.setFireworks(false); }}>off</button></div></div>
          <div className="row"><span>Budget</span><div className="seg"><button className={game.mode === 'real' ? 'on' : ''} onClick={() => reset('real')}>Real {money(BUDGETS.real)}</button><button className={game.mode === 'dream' ? 'on' : ''} onClick={() => reset('dream')}>Dream {money(BUDGETS.dream)}</button></div></div>
          <p className="fine">Changing the budget starts a fresh layout. Layouts are saved on this device.</p>
          <button className="ic wide" onClick={() => { setPanel(null); setPlacing(null); setSelected(null); setDrawing(false); setSheet(true); setTut({ step: 0, base: game.items.length }); }}>Show the tutorial</button>
          <button className="ic no wide" onClick={() => { if (confirm_('Clear everything you have built?')) reset(game.mode); }}>Start over</button>
          <p className="fine">The map was traced by hand from satellite pictures and the ground heights are estimates. Layouts made here are just for fun and are not the plan for the real event.</p>
        </Modal>
      )}
      {intro && <Intro onStart={(m) => { localStorage.setItem(SEEN, '1'); setIntro(false); if (m !== game.mode) reset(m); setSheet(true); setTut({ step: 0, base: m !== game.mode ? 0 : game.items.length }); }} />}
    </div>
  );
}
const confirm_ = (t) => (typeof window !== 'undefined' ? window.confirm(t) : true);

function Raised({ night, paused }) {
  const [v, setV] = useState(0);
  const secs = useRef(0);
  useEffect(() => { if (paused) return; const id = setInterval(() => { secs.current += 0.2; setV(Math.min(1, (secs.current / 70) % 1.2)); }, 200); return () => clearInterval(id); }, [paused]);
  return <div className="chip" style={{ textAlign: 'right' }}><small>Raised tonight</small><b className="gold">{money(Math.max(0, night) * Math.min(1, v))}</b></div>;
}

function Modal({ title, onClose, children }) {
  return (<div className="modal" onClick={onClose}><div className="panel" onClick={(e) => e.stopPropagation()}><div className="ph"><h2>{title}</h2><button className="ic" onClick={onClose} aria-label="Close">✕</button></div>{children}</div></div>);
}

function Score({ ev, game, onClose, onWalk, onShare }) {
  const P = [['Sparkle', ev.parts.sparkle, 300, '✨'], ['Wow factor', ev.parts.wow, 200, '😮'], ['Things to do', ev.parts.fun, 200, '🎯'], ['Variety', ev.parts.variety, 100, '🎁'], ['Food', ev.parts.food, 120, '🍔'], ['Comfort', ev.parts.comfort, 80, '🚻']];
  return (
    <Modal title="Your LIGGIEfees" onClose={onClose}>
      <div className="big-rate"><Stars v={stars(ev.rating)} /><b>{ev.rating}</b><small>out of 1000</small></div>
      <div className="kv"><span>Guests a night</span><b>{ev.guests.toLocaleString('en-ZA')}</b></div>
      <div className="kv"><span>Raised a night</span><b>{money(ev.night)}</b></div>
      <div className="kv"><span>Over {NIGHTS} nights</span><b>{money(ev.season)}</b></div>
      <div className="kv"><span>What you spent</span><b>- {money(ev.spent)}</b></div>
      <div className="kv total"><span>Estimated raised for charity</span><b>{money(Math.max(0, ev.net))}</b></div>
      <div className="bars">{P.map(([n, v, m, ic]) => <div key={n} className="bar-row"><span>{ic} {n}</span><div className="track"><div style={{ width: `${Math.min(100, (v / m) * 100)}%` }} /></div></div>)}</div>
      {ev.tips.length > 0 && <ul className="tips">{ev.tips.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>}
      <p className="fine">These numbers are a game, not a forecast. Money raised is guests' donations plus the charity's share of sales, minus running costs and what you spent building.</p>
      <div className="btns2"><button className="go" onClick={onWalk}>🚶 Walk through it</button><button className="ic" onClick={onShare}>📤 Share</button></div>
    </Modal>
  );
}

function Intro({ onStart }) {
  const [m, setM] = useState('real');
  return (
    <div className="modal intro">
      <div className="panel">
        <div className="star">★</div>
        <h1>Build your own<br />LIGGIEfees</h1>
        <p>Our town. Our people. Our lights.</p>
        <p className="sm">This is the real Memel Rd property in Newcastle. Place the candy canes, the giant tree, the stalls and the stage, then take a night-time walk through what you built.</p>
        <ul className="how"><li><b>Drag</b> to move around, <b>pinch</b> to zoom, <b>two fingers</b> to turn.</li><li>Pick something from <b>Build</b>, move it where you like, tap <b>✓</b>.</li><li>Draw your route with <b>Path</b>, then tap <b>Walk it</b>.</li></ul>
        <div className="seg wide"><button className={m === 'real' ? 'on' : ''} onClick={() => setM('real')}>Real budget<br /><small>{money(BUDGETS.real)}</small></button><button className={m === 'dream' ? 'on' : ''} onClick={() => setM('dream')}>Dream big<br /><small>{money(BUDGETS.dream)}</small></button></div>
        <button className="go wide" onClick={() => onStart(m)}>Start building</button>
        <p className="fine">Just for fun while we wait for the lights. Layouts made here are not the plan for the real event.</p>
      </div>
    </div>
  );
}
