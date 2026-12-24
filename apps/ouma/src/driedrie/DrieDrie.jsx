import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SLOTS, deal, freeTiles, hint as findHint, isStuck, isWon, reshuffle, take, tilesLeft } from './engine.js';
import { randomSeed, dailySeed, isDailySeed } from '../shared/random.js';
import { load as loadAll, save as saveAll, fmtTime, fmtDaily, plural } from '../shared/util.js';
import { winMessage } from '../shared/season.js';
import GameBar from '../shared/GameBar.jsx';
import Picture, { pictureName } from './Picture.jsx';
import './driedrie.css';

const load = (k, d) => loadAll('driedrie.' + k, d);
const save = (k, v) => saveAll('driedrie.' + k, v);
const MAX_UNDO = 200, SAVED_UNDO = 30;
// The heap is dealt tall or wide to suit the screen. Decided when a game is dealt.
const portrait = () => innerHeight > innerWidth;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function DrieDrie({ onExit }) {
  const [game, setGame] = useState(() => load('game', null) || deal(dailySeed(), portrait()));
  const [elapsed, setElapsed] = useState(() => load('elapsed', 0));
  const [history, setHistory] = useState(() => load('history', []));
  const [hint, setHint] = useState(null);
  const [noHint, setNoHint] = useState(false);
  const [shake, setShake] = useState(null);
  const [matched, setMatched] = useState(null); // the slots just before a three disappears, shown for a moment
  const [armed, setArmed] = useState(null);
  const from = useRef(new Map());                // where each taken tile was on the screen, so it can fly to its slot

  const free = useMemo(() => new Set(freeTiles(game)), [game]);
  const left = tilesLeft(game), started = history.length > 0 || game.gone.length > 0;
  const won = isWon(game) && !matched, stuck = isStuck(game);

  useEffect(() => save('game', game), [game]);
  useEffect(() => save('elapsed', elapsed), [elapsed]);
  useEffect(() => save('history', history.slice(-SAVED_UNDO)), [history]);

  const running = started && !isWon(game) && !stuck;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => { if (!document.hidden) setElapsed(e => e + 1); }, 1000);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (!matched) return;
    const t = setTimeout(() => setMatched(null), 650);
    return () => clearTimeout(t);
  }, [matched]);

  useEffect(() => {
    if (!hint && !noHint) return;
    const t = setTimeout(() => { setHint(null); setNoHint(false); }, 4000);
    return () => clearTimeout(t);
  }, [hint, noHint]);

  const clear = () => { setHint(null); setNoHint(false); setMatched(null); };
  // Only what changes is kept for undo; the heap itself stays the same all game.
  const push = next => {
    const { kinds, gone, tray, shuffles } = game;
    setHistory(h => [...h.slice(-MAX_UNDO + 1), { kinds, gone, tray, shuffles }]);
    clear();
    setGame(next);
  };
  const newGame = seed => { clear(); setHistory([]); setElapsed(0); setGame(deal(seed, portrait())); };
  const undo = () => {
    if (!history.length) return;
    clear();
    setGame({ ...game, ...history[history.length - 1] });
    setHistory(h => h.slice(0, -1));
  };
  const doShuffle = () => push(reshuffle(game));
  const showHint = () => { const h = findHint(game); setHint(h); setNoHint(!h); };

  const onTile = (id, el) => {
    const got = take(game, id);
    if (!got) {
      if (stuck) return;
      setShake(id);
      setTimeout(() => setShake(s => (s === id ? null : s)), 350);
      return;
    }
    from.current.set(id, el.getBoundingClientRect());
    push(got.state);
    if (got.three) setMatched({ slots: got.full, kind: game.kinds[id] });
  };

  const confirm = (key, action) => {
    if (!started || won || armed === key) { setArmed(null); action(); return; }
    setArmed(key);
    setTimeout(() => setArmed(a => (a === key ? null : a)), 3000);
  };

  const today = dailySeed();
  const label = isDailySeed(game.seed) ? (game.seed === today ? 'Vandag se spel' : 'Spel van ' + fmtDaily(game.seed)) : 'Nog ’n spel';
  const slots = matched ? matched.slots : game.tray;

  return (
    <div className="app wide driedrie">
      <GameBar title="Drie-drie" sub={label} moves={left} movesLabel={['teël', 'teëls']} time={elapsed} onExit={onExit} />

      <div className={'slots' + (game.tray.length === SLOTS - 1 && !matched ? ' nearly' : '')} aria-label="Jou ses plekke">
        {Array.from({ length: SLOTS }, (_, i) => (
          <div className="place" key={i}>
            {slots[i] !== undefined && (
              <Landed key={slots[i]} id={slots[i]} kind={game.kinds[slots[i]]} from={from.current}
                going={!!matched && game.kinds[slots[i]] === matched.kind} />
            )}
          </div>
        ))}
      </div>

      <Heap game={game} free={free} hint={hint} shake={shake} onTile={onTile} />

      {noHint && !stuck && <div className="float note">Geen drie is naby nie. <button onClick={doShuffle}>Skommel</button></div>}

      <nav className="tools">
        <button onClick={() => confirm('new', () => newGame(randomSeed()))}>{armed === 'new' ? 'Seker?' : 'Nuwe spel'}</button>
        <button onClick={showHint} disabled={stuck || isWon(game)}>Wenk</button>
        <button onClick={doShuffle} disabled={isWon(game)}>Skommel</button>
        <button onClick={undo} disabled={!history.length || isWon(game)}>Ontdoen</button>
      </nav>

      {stuck && (
        <div className="win low" role="dialog" aria-label="Al ses plekke is vol">
          <div className="win-card">
            <h2>Al ses plekke is vol</h2>
            <p>Geen nood nie! Skommel sit die ses teëls terug en meng die hoop.</p>
            <div className="row">
              <button className="primary" onClick={doShuffle}>Skommel</button>
              <button onClick={undo} disabled={!history.length}>Ontdoen</button>
              <button onClick={() => newGame(randomSeed())}>Nuwe spel</button>
            </div>
          </div>
        </div>
      )}

      {won && (
        <div className="win" role="dialog" aria-label="Jy het gewen">
          <div className="win-card">
            <div className="party" aria-hidden="true">{[0, 1, 2].map(k => <Picture key={k} kind={k} />)}</div>
            <h2>{winMessage()}</h2>
            <p>Die hele hoop in {fmtTime(elapsed)}{game.shuffles ? `, met ${plural(game.shuffles, 'skommeling', 'skommelings')}` : ''}.</p>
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

/* A tile in a slot. It flies there from its place on the heap. */
function Landed({ id, kind, from, going }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const a = from.get(id);
    from.delete(id);
    if (!a || calm()) return;
    const b = ref.current.getBoundingClientRect();
    ref.current.animate(
      [{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` }, { transform: 'none' }],
      { duration: 260, easing: 'cubic-bezier(.2, .7, .3, 1)' }
    );
  }, []);
  return <div ref={ref} className={'dd-tile' + (going ? ' going' : '')} role="img" aria-label={pictureName(kind)}><Picture kind={kind} /></div>;
}

/* The heap, sized to fit the screen, drawn from the bottom up. */
function Heap({ game, free, hint, shake, onTile }) {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 360, h: 500 });

  useLayoutEffect(() => {
    const el = ref.current;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ w: r.width, h: Math.max(240, innerHeight - r.top - scrollY - 92) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    addEventListener('resize', measure);
    return () => { ro.disconnect(); removeEventListener('resize', measure); };
  }, []);

  const size = useMemo(() => ({
    x: Math.min(...game.pos.map(p => p.x)), y: Math.min(...game.pos.map(p => p.y)),
    w: Math.max(...game.pos.map(p => p.x)), h: Math.max(...game.pos.map(p => p.y))
  }), [game.pos]);
  const cols = size.w - size.x + 1.06, rows = size.h - size.y + 1.12;
  const w = Math.min(box.w / cols, box.h / rows, 104);
  const gone = new Set(game.gone), hinted = new Set(hint || []);

  return (
    <main className="heap" ref={ref}>
      <div className="tiles" style={{ width: cols * w, height: rows * w, '--w': w + 'px' }}>
        {game.pos.map((p, id) => !gone.has(id) && (
          <button key={id} onClick={e => onTile(id, e.currentTarget)}
            className={'dd-tile' + (free.has(id) ? '' : ' covered') + (hinted.has(id) ? ' hint' : '') + (shake === id ? ' shake' : '')}
            aria-label={pictureName(game.kinds[id]) + (free.has(id) ? '' : ', toe')} tabIndex={free.has(id) ? 0 : -1}
            style={{ left: (p.x - size.x + 0.03) * w, top: (p.y - size.y + 0.03) * w, rotate: p.r + 'deg' }}>
            <Picture kind={game.kinds[id]} />
          </button>
        ))}
      </div>
    </main>
  );
}
