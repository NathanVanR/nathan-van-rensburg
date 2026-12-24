import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { deal, isFree, matches, openPairs, remove, reshuffle, tilesLeft, isWon } from './engine.js';
import { randomSeed, dailySeed, isDailySeed } from '../shared/random.js';
import { load as loadAll, save as saveAll, fmtTime, fmtDaily, plural } from '../shared/util.js';
import { winMessage } from '../shared/season.js';
import GameBar from '../shared/GameBar.jsx';
import Face, { tileName } from './Face.jsx';
import './mahjong.css';

const load = (k, d) => loadAll('mahjong.' + k, d);
const save = (k, v) => saveAll('mahjong.' + k, v);
const MAX_UNDO = 200;
// A portrait screen gets a narrower layout, so the tiles come out bigger. Decided when a game is dealt.
const portrait = () => innerHeight > innerWidth;

// A saved game nobody has touched is dealt again, so it gets the layout that suits the screen now.
const start = () => {
  const saved = load('game', null);
  if (!saved) return deal(dailySeed(), portrait());
  return saved.removed || saved.shuffles ? saved : deal(saved.seed, portrait());
};

export default function Mahjong({ onExit }) {
  const [game, setGame] = useState(start);
  const [elapsed, setElapsed] = useState(() => load('elapsed', 0));
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [hint, setHint] = useState(null);
  const [shake, setShake] = useState(null);
  const [leaving, setLeaving] = useState([]);
  const [armed, setArmed] = useState(null);

  const won = isWon(game);
  const pairs = useMemo(() => openPairs(game.tiles), [game]);
  const free = useMemo(() => new Set(game.tiles.filter(t => isFree(game.tiles, t)).map(t => t.id)), [game]);
  const left = tilesLeft(game);

  useEffect(() => save('game', game), [game]);
  useEffect(() => save('elapsed', elapsed), [elapsed]);

  useEffect(() => {
    if (won || game.removed === 0) return;
    const t = setInterval(() => { if (!document.hidden) setElapsed(e => e + 1); }, 1000);
    return () => clearInterval(t);
  }, [won, game.removed === 0]);

  const push = next => {
    setHistory(h => [...h.slice(-MAX_UNDO + 1), game]);
    setGame(next);
    setSelected(null);
    setHint(null);
  };

  const newGame = seed => {
    setGame(deal(seed, portrait()));
    setHistory([]);
    setElapsed(0);
    setSelected(null);
    setHint(null);
  };

  const undo = () => {
    if (!history.length) return;
    setGame(history[history.length - 1]);
    setHistory(h => h.slice(0, -1));
    setSelected(null);
    setHint(null);
  };

  const onTile = t => {
    if (!free.has(t.id)) {
      setShake(t.id);
      setTimeout(() => setShake(s => (s === t.id ? null : s)), 350);
      return;
    }
    if (selected === null || selected === t.id) { setSelected(selected === t.id ? null : t.id); return; }
    const other = game.tiles[selected];
    if (matches(other, t)) {
      const next = remove(game, other.id, t.id);
      if (next) {
        setLeaving([other.id, t.id]);
        setTimeout(() => setLeaving([]), 320);
        push(next);
        return;
      }
    }
    setSelected(t.id);
  };

  const showHint = () => {
    if (!pairs.length) return;
    const [a, b] = pairs[Math.floor(Math.random() * pairs.length)];
    setSelected(null);
    setHint([a.id, b.id]);
    setTimeout(() => setHint(h => (h && h[0] === a.id ? null : h)), 2200);
  };

  const doShuffle = () => push(reshuffle(game));

  const confirm = (key, action) => {
    if (game.removed === 0 || won || armed === key) { setArmed(null); action(); return; }
    setArmed(key);
    setTimeout(() => setArmed(a => (a === key ? null : a)), 3000);
  };

  const today = dailySeed();
  const label = isDailySeed(game.seed) ? (game.seed === today ? 'Vandag se spel' : 'Spel van ' + fmtDaily(game.seed)) : 'Spel ' + game.seed;

  return (
    <div className="app wide mahjong">
      <GameBar title="Mahjong" sub={`${label} · ${plural(pairs.length, 'paar', 'pare')} oop`} moves={left}
        movesLabel={['teël', 'teëls']} time={elapsed} onExit={onExit} />

      <Table game={game} free={free} selected={selected} hint={hint} shake={shake} leaving={leaving} onTile={onTile} />

      {!won && !pairs.length && (
        <div className="float note">Geen pare oor nie. <button onClick={doShuffle}>Skommel</button></div>
      )}

      <nav className="tools">
        <button onClick={() => confirm('new', () => newGame(randomSeed()))}>{armed === 'new' ? 'Seker?' : 'Nuwe spel'}</button>
        <button onClick={showHint} disabled={!pairs.length || won}>Wenk</button>
        <button onClick={doShuffle} disabled={won || left < 4}>Skommel</button>
        <button onClick={undo} disabled={!history.length}>Ontdoen</button>
      </nav>

      {won && (
        <div className="win" role="dialog" aria-label="Jy het gewen">
          <div className="win-card">
            <h2>{winMessage()}</h2>
            <p>Al 72 pare in {fmtTime(elapsed)}{game.shuffles ? `, met ${plural(game.shuffles, 'skommeling', 'skommelings')}` : ''}.</p>
            <div className="row">
              <button className="primary" onClick={() => newGame(randomSeed())}>Nuwe spel</button>
              {game.seed !== today && <button onClick={() => newGame(today)}>Vandag s'n</button>}
              <button onClick={onExit}>Terug</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* The tiles, sized to fit the screen. Each layer sits a little up and to the left of the one below, and each
   tile's thickness is a shadow to the lower right. Drawn layer by layer, then left to right, then top to bottom,
   so every tile covers the edges of the ones it should. */
function Table({ game, free, selected, hint, shake, leaving, onTile }) {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 360, h: 600 });

  useLayoutEffect(() => {
    const el = ref.current;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: Math.max(260, innerHeight - r.top - 92) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    addEventListener('resize', measure);
    return () => { ro.disconnect(); removeEventListener('resize', measure); };
  }, []);

  const order = useMemo(() => game.tiles.slice().sort((a, b) => a.z - b.z || a.x - b.x || a.y - b.y).map(t => t.id), [game.seed, game.tall]);

  let maxX = 0, maxY = 0, maxZ = 0;
  for (const t of game.tiles) { maxX = Math.max(maxX, t.x); maxY = Math.max(maxY, t.y); maxZ = Math.max(maxZ, t.z); }
  const cols = (maxX + 2) / 2, rows = (maxY + 2) / 2;
  const RATIO = 1.3, DEPTH = 0.11;
  const w = Math.min(box.w / (cols + DEPTH * (maxZ + 2)), box.h / (rows * RATIO + DEPTH * (maxZ + 2)));
  const h = w * RATIO, d = w * DEPTH;
  const width = cols * w + d * (maxZ + 2), height = rows * h + d * (maxZ + 2);
  const pad = d * maxZ;

  const hinted = new Set(hint || []);
  const out = new Set(leaving);

  return (
    <main className="table" ref={ref}>
      <div className="tiles" style={{ width, height, '--w': w + 'px', '--d': d + 'px' }}>
        {order.map(id => {
          const t = game.tiles[id];
          if (t.gone && !out.has(id)) return null;
          const cls = 'tile'
            + (t.gone ? ' leaving' : '')
            + (free.has(id) ? ' free' : ' blocked')
            + (selected === id ? ' selected' : '')
            + (hinted.has(id) ? ' hint' : '')
            + (shake === id ? ' shake' : '');
          return (
            <button key={id} className={cls} onClick={() => !t.gone && onTile(t)} aria-label={tileName(t.kind) + (free.has(id) ? '' : ', vas')}
              style={{ width: w, height: h, transform: `translate(${t.x / 2 * w - t.z * d + pad}px, ${t.y / 2 * h - t.z * d + pad}px)` }}>
              <Face kind={t.kind} />
            </button>
          );
        })}
      </div>
    </main>
  );
}
