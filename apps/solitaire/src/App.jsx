import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  SUITS, RANKS, isRed, cardName, deal, move, drawStock, destinations, pick,
  isWon, canAutoFinish, autoStep, isStuck, randomSeed, dailySeed
} from './engine.js';

/* Storage is a convenience: it can be missing or full, so every call is guarded. */
const load = (k, d) => { try { const v = localStorage.getItem('solitaire.' + k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('solitaire.' + k, JSON.stringify(v)); } catch { /* ignore */ } };

const isDecember = () => new Date().getMonth() === 11;
const fmtTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const fmtDaily = seed => {
  const d = new Date(Math.floor(seed / 10000), Math.floor(seed / 100) % 100 - 1, seed % 100);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
const isDailySeed = seed => seed >= 20000101 && seed <= 29991231;

const MAX_UNDO = 300;

export default function App() {
  const [draw, setDraw] = useState(() => load('draw', 1));
  const [game, setGame] = useState(() => load('game', null) || deal(dailySeed(), load('draw', 1)));
  const [elapsed, setElapsed] = useState(() => load('elapsed', 0));
  const [history, setHistory] = useState([]);
  const [shake, setShake] = useState(null);
  const [moved, setMoved] = useState(() => new Set());
  const [armed, setArmed] = useState(null);
  const [finishing, setFinishing] = useState(false);
  const lastTap = useRef(null);

  const won = isWon(game);
  const stuck = useMemo(() => isStuck(game), [game]);
  const autoReady = canAutoFinish(game);

  useEffect(() => save('game', game), [game]);
  useEffect(() => save('elapsed', elapsed), [elapsed]);
  useEffect(() => save('draw', draw), [draw]);
  useEffect(() => { document.documentElement.toggleAttribute('data-xmas', isDecember()); }, []);

  // The clock runs from the first move until the game is won, and only while the page is visible.
  useEffect(() => {
    if (won || game.moves === 0) return;
    const t = setInterval(() => { if (!document.hidden) setElapsed(e => e + 1); }, 1000);
    return () => clearInterval(t);
  }, [won, game.moves === 0]);

  const changedIds = (a, b) => {
    const where = s => {
      const m = new Map();
      s.stock.forEach(c => m.set(c.id, 's'));
      s.waste.forEach(c => m.set(c.id, 'w'));
      s.found.forEach((p, i) => p.forEach(c => m.set(c.id, 'f' + i)));
      s.tab.forEach((p, i) => p.forEach(c => m.set(c.id, 't' + i)));
      return m;
    };
    const wa = where(a), wb = where(b), out = new Set();
    wb.forEach((v, id) => { if (wa.get(id) !== v) out.add(id); });
    return out;
  };

  const commit = next => {
    setHistory(h => [...h.slice(-MAX_UNDO + 1), game]);
    setMoved(changedIds(game, next));
    setGame(next);
  };

  const newGame = (seed, d = draw) => {
    lastTap.current = null;
    setFinishing(false);
    setHistory([]);
    setElapsed(0);
    setMoved(new Set());
    setGame(deal(seed, d));
  };

  const undo = () => {
    if (!history.length || finishing) return;
    lastTap.current = null;
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    setMoved(changedIds(game, prev));
    setGame(prev);
  };

  const onStock = () => {
    if (finishing) return;
    lastTap.current = null;
    const next = drawStock(game);
    if (next) commit(next);
  };

  /* Tap a card: it goes to its best spot. Tap the same card again straight away and it tries the next spot,
     so a card that went to the foundation can be sent to a column instead. */
  const onCard = (id, src) => {
    if (finishing) return;
    const lt = lastTap.current;
    if (lt && lt.id === id && lt.after === game) {
      const opts = destinations(lt.before, lt.src);
      if (opts.length > 1) {
        const i = (lt.i + 1) % opts.length;
        const next = move(lt.before, lt.src, opts[i]);
        lastTap.current = { ...lt, i, after: next };
        setMoved(changedIds(game, next));
        setGame(next);
        return;
      }
    }
    const opts = destinations(game, src);
    if (!opts.length) {
      lastTap.current = null;
      setShake(id);
      setTimeout(() => setShake(s => (s === id ? null : s)), 350);
      return;
    }
    const next = move(game, src, opts[0]);
    lastTap.current = { id, src, i: 0, before: game, after: next };
    commit(next);
  };

  // A drag ends over a pile: make the move if it is legal. Returns whether it was.
  const onDrop = (src, dst) => {
    if (finishing) return false;
    const next = move(game, src, dst);
    if (!next) return false;
    lastTap.current = null;
    commit(next);
    return true;
  };

  // Auto finish: send the cards home one at a time so it can be watched.
  useEffect(() => {
    if (!finishing) return;
    if (won) { setFinishing(false); return; }
    const t = setTimeout(() => { const n = autoStep(game); if (n) commit(n); else setFinishing(false); }, 90);
    return () => clearTimeout(t);
  }, [finishing, game, won]); // eslint-disable-line react-hooks/exhaustive-deps

  // Two-tap confirm for actions that throw away a game in progress.
  const confirm = (key, action) => {
    if (game.moves === 0 || won || armed === key) { setArmed(null); action(); return; }
    setArmed(key);
    setTimeout(() => setArmed(a => (a === key ? null : a)), 3000);
  };

  useEffect(() => {
    const onKey = e => {
      if (e.target.closest?.('input, textarea')) return;
      if ((e.key === 'z' && (e.ctrlKey || e.metaKey)) || e.key === 'u') { e.preventDefault(); undo(); }
      else if (e.key === ' ' || e.key === 'd') { e.preventDefault(); onStock(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const today = dailySeed();
  const label = isDailySeed(game.seed) ? (game.seed === today ? 'Daily deal' : 'Deal of ' + fmtDaily(game.seed)) : 'Game ' + game.seed;

  return (
    <div className="app">
      <header className="bar">
        <div className="title">
          <h1>Solitaire</h1>
          <small>{label} · draw {game.draw}</small>
        </div>
        <div className="stats" aria-live="off">
          <span><b>{game.moves}</b> moves</span>
          <span><b>{fmtTime(elapsed)}</b></span>
        </div>
      </header>

      <Board game={game} onStock={onStock} onCard={onCard} onDrop={onDrop} shake={shake} moved={moved} />

      {autoReady && !finishing && (
        <div className="float"><button className="primary" onClick={() => setFinishing(true)}>Finish the game</button></div>
      )}
      {stuck && !won && (
        <div className="float note">No moves left. <button onClick={undo} disabled={!history.length}>Undo</button></div>
      )}

      <nav className="tools">
        <button onClick={() => confirm('new', () => newGame(randomSeed()))}>{armed === 'new' ? 'Sure?' : 'New game'}</button>
        <button onClick={() => confirm('daily', () => newGame(today))} disabled={game.seed === today && game.moves === 0}>
          {armed === 'daily' ? 'Sure?' : 'Daily deal'}
        </button>
        <button onClick={() => confirm('draw', () => { const d = draw === 1 ? 3 : 1; setDraw(d); newGame(game.seed, d); })}
          title="Restarts this deal with the other draw">
          {armed === 'draw' ? 'Restart?' : `Draw ${draw === 1 ? 3 : 1}`}
        </button>
        <button onClick={undo} disabled={!history.length || finishing}>Undo</button>
      </nav>

      <footer className="foot"><a href="/">natevr.net</a><a href="/games/">Games room</a></footer>

      {won && (
        <div className="win" role="dialog" aria-label="You won">
          <div className="win-card">
            <h2>{isDecember() ? 'Merry Christmas, you won!' : 'You won!'}</h2>
            <p>{game.moves} moves in {fmtTime(elapsed)}, drawing {game.draw}.</p>
            <div className="row">
              <button className="primary" onClick={() => newGame(randomSeed())}>New game</button>
              {game.seed !== today && <button onClick={() => newGame(today)}>Daily deal</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* All 52 cards live in one layer, positioned absolutely, so a move is just a change of position and the
   browser animates it. Columns squeeze their fan when they would run off the bottom of the screen. */
function Board({ game, onStock, onCard, onDrop, shake, moved }) {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 360, h: 640 });
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: Math.max(320, innerHeight - r.top - 112) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    addEventListener('resize', measure);
    return () => { ro.disconnect(); removeEventListener('resize', measure); };
  }, []);

  const gap = Math.max(4, Math.round(box.w * 0.014));
  const cw = (box.w - gap * 6) / 7;
  const ch = cw * 1.4;
  const colX = i => i * (cw + gap);
  const tabY = ch + gap * 3;

  const cards = [];
  const put = (c, x, y, z, src, active) => cards.push({ c, x, y, z, src, active });

  game.stock.forEach((c, i) => put(c, colX(0), 0, i, null, false));

  const shown = game.draw === 3 ? Math.min(3, game.waste.length) : Math.min(1, game.waste.length);
  game.waste.forEach((c, i) => {
    const k = i - (game.waste.length - shown);
    const x = colX(1) + (k > 0 ? k * cw * 0.26 : 0);
    put(c, x, 0, 100 + i, { from: 'waste' }, i === game.waste.length - 1);
  });

  game.found.forEach((p, f) => p.forEach((c, i) => put(c, colX(3 + f), 0, 200 + i, { from: 'found', pile: f }, i === p.length - 1)));

  let boardH = tabY + ch;
  const colBottom = [];
  game.tab.forEach((p, col) => {
    const down = cw * 0.15, up = cw * 0.33;
    const offsets = p.slice(0, -1).map(c => (c.up ? up : down));
    const need = offsets.reduce((a, b) => a + b, 0);
    const room = box.h - tabY - ch;
    const scale = need > room && need > 0 ? Math.max(0.3, room / need) : 1;
    let y = tabY;
    p.forEach((c, i) => {
      put(c, colX(col), y, 300 + i, { from: 'tab', col, idx: i }, c.up);
      if (i < offsets.length) y += offsets[i] * scale;
    });
    colBottom[col] = y + ch;
    boardH = Math.max(boardH, y + ch);
  });

  /* Dragging: press a face-up card (and whatever sits on it in a column) and move more than a few pixels.
     On release the cards go to the legal pile they overlap most; anywhere else they slide back. A press that
     never moves far is a tap. */
  const pos = new Map(cards.map(k => [k.c.id, k]));

  const targets = () => [
    ...[0, 1, 2, 3].map(f => ({ dst: { to: 'found', pile: f }, x: colX(3 + f), y: 0, w: cw, h: ch })),
    ...[0, 1, 2, 3, 4, 5, 6].map(col => ({ dst: { to: 'tab', col }, x: colX(col), y: tabY, w: cw, h: Math.max(colBottom[col], tabY + ch) - tabY }))
  ];

  const onDown = (e, c, src) => {
    if (e.button > 0 || !pick(game, src)) { dragRef.current = { id: c.id, src, tapOnly: true, sx: e.clientX, sy: e.clientY }; return; }
    const ids = src.from === 'tab' ? game.tab[src.col].slice(src.idx).map(k => k.id) : [c.id];
    dragRef.current = { id: c.id, src, ids: new Set(ids), sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, moving: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onMoveP = e => {
    const d = dragRef.current;
    if (!d || d.tapOnly) return;
    d.dx = e.clientX - d.sx;
    d.dy = e.clientY - d.sy;
    if (!d.moving && Math.hypot(d.dx, d.dy) < 7) return;
    d.moving = true;
    setDrag({ ids: d.ids, dx: d.dx, dy: d.dy });
  };

  const onUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (!d.moving) { onCard(d.id, d.src); return; }
    setDrag(null);
    const lead = pos.get(d.id);
    const lx = lead.x + d.dx, ly = lead.y + d.dy;
    let best = null, bestArea = 0;
    for (const t of targets()) {
      const ox = Math.min(lx + cw, t.x + t.w) - Math.max(lx, t.x);
      const oy = Math.min(ly + ch, t.y + t.h) - Math.max(ly, t.y);
      if (ox <= 0 || oy <= 0) continue;
      const area = ox * oy;
      if (area > bestArea && move(game, d.src, t.dst)) { best = t; bestArea = area; }
    }
    if (best) onDrop(d.src, best.dst);
  };

  const onCancel = () => { dragRef.current = null; setDrag(null); };

  const slot = (x, y, cls, extra = {}) => <div className={'slot ' + cls} style={{ width: cw, height: ch, transform: `translate(${x}px, ${y}px)` }} {...extra} />;

  return (
    <main className="board" ref={ref} style={{ height: boardH, '--cw': cw + 'px' }}>
      <button className="slot stock-slot" style={{ width: cw, height: ch }} onClick={onStock}
        aria-label={game.stock.length ? 'Draw from the stock' : 'Turn the waste back over'}>
        {!game.stock.length && game.waste.length > 0 && <span className="recycle">↻</span>}
      </button>
      {slot(colX(1), 0, 'waste-slot')}
      {[0, 1, 2, 3].map(f => <div key={'f' + f}>{slot(colX(3 + f), 0, 'found-slot', { 'data-suit': SUITS[f] })}</div>)}
      {[0, 1, 2, 3, 4, 5, 6].map(col => <div key={'t' + col}>{slot(colX(col), tabY, 'tab-slot')}</div>)}

      {cards.map(({ c, x, y, z, src, active }) => {
        const dragging = drag?.ids.has(c.id);
        const tx = x + (dragging ? drag.dx : 0), ty = y + (dragging ? drag.dy : 0);
        return (
        <button
          key={c.id}
          className={'card' + (c.up ? ' up' : ' down') + (isRed(c) ? ' red' : '') + (shake === c.id ? ' shake' : '') + (dragging ? ' dragging' : '')}
          style={{ width: cw, height: ch, transform: `translate(${tx}px, ${ty}px)`, zIndex: z + (dragging ? 2000 : moved.has(c.id) ? 1000 : 0) }}
          // Pointer presses are handled by the drag code; a click with no pointer (Enter or Space) is the keyboard.
          onClick={e => { if (!src) onStock(); else if (active && e.detail === 0) onCard(c.id, src); }}
          onPointerDown={src && active ? e => onDown(e, c, src) : undefined}
          onPointerMove={src && active ? onMoveP : undefined}
          onPointerUp={src && active ? onUp : undefined}
          onPointerCancel={src && active ? onCancel : undefined}
          tabIndex={active || !src ? 0 : -1}
          aria-label={c.up ? cardName(c) : 'Face-down card'}
        >
          {c.up && (
            <>
              <span className="corner">{RANKS[c.r]}<i>{SUITS[c.s]}</i></span>
              <span className="pip">{c.r > 10 ? RANKS[c.r] : SUITS[c.s]}</span>
            </>
          )}
        </button>
        );
      })}
    </main>
  );
}
