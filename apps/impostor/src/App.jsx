import { useState } from 'react';
import { CATEGORIES, RANDOM_MIX, MIN_PLAYERS, MAX_PLAYERS, maxImpostors, newGame } from './game.js';

const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

function Setup({ onStart }) {
  const [names, setNames] = useState(() => load('imp-names', []));
  const [draft, setDraft] = useState('');
  const [imps, setImps] = useState(() => load('imp-count', 1));
  const [cat, setCat] = useState(() => load('imp-cat', RANDOM_MIX));
  const [hint, setHint] = useState(() => load('imp-hint', false));
  const [err, setErr] = useState('');
  const maxImps = maxImpostors(names.length);
  const impsEff = Math.min(imps, maxImps);

  const add = e => {
    e.preventDefault();
    const n = draft.trim();
    if (!n) return;
    if (names.some(x => x.toLowerCase() === n.toLowerCase())) return setErr('That name is already in.');
    if (names.length >= MAX_PLAYERS) return setErr(`Max ${MAX_PLAYERS} players.`);
    setErr('');
    setNames([...names, n]);
    setDraft('');
  };
  const start = () => {
    save('imp-names', names); save('imp-count', impsEff); save('imp-cat', cat); save('imp-hint', hint);
    onStart({ names, imps: impsEff, cat, hint });
  };

  return (
    <>
      <h1>Impo<span>stor</span></h1>
      <p>Pass-and-play on one device. Everyone but the impostor gets the same secret word. Give clues, find the faker.</p>

      <div className="card">
        <h2>Players ({names.length})</h2>
        <form className="row" onSubmit={add}>
          <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add a name" maxLength={14} aria-label="Player name" />
          <button type="submit">Add</button>
        </form>
        {err && <div className="err" role="alert">{err}</div>}
        <div className="plist">
          {names.map((n, i) => (
            <div className="pill" key={n}>
              <span>{n}</span>
              <button className="ghost" aria-label={`Remove ${n}`} onClick={() => setNames(names.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
        </div>
        {names.length < MIN_PLAYERS && <p style={{ marginTop: 10 }}>Need at least {MIN_PLAYERS} players.</p>}
      </div>

      <div className="card">
        <h2>Rules</h2>
        <div className="row between field">
          <span>Impostors</span>
          <div className="stepper">
            <button aria-label="Fewer impostors" disabled={impsEff <= 1} onClick={() => setImps(impsEff - 1)}>−</button>
            <b>{impsEff}</b>
            <button aria-label="More impostors" disabled={impsEff >= maxImps} onClick={() => setImps(impsEff + 1)}>+</button>
          </div>
        </div>
        <div className="field">
          <label htmlFor="cat">Category</label>
          <select id="cat" value={cat} onChange={e => setCat(e.target.value)}>
            {[RANDOM_MIX, ...Object.keys(CATEGORIES)].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <label className="row">
          <input type="checkbox" style={{ width: 20, height: 20 }} checked={hint} onChange={e => setHint(e.target.checked)} />
          <span>Tell the impostor the category</span>
        </label>
      </div>

      <button className="primary" disabled={names.length < MIN_PLAYERS} onClick={start}>Start game</button>
    </>
  );
}

function Pass({ game, onDone }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const name = game.order[i];
  const isImp = game.impostors.includes(name);
  const last = i + 1 >= game.order.length;
  const next = () => { setShown(false); if (last) onDone(); else setI(i + 1); };

  return (
    <>
      <div className="dots" aria-hidden="true">{game.order.map((_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</div>
      <div className="stage">
        {!shown ? (
          <>
            <p>Pass the device to</p>
            <div className="big">{name}</div>
            <p>Make sure nobody else is looking.</p>
            <button className="primary full" onClick={() => setShown(true)}>Show my role</button>
          </>
        ) : (
          <>
            <p>{name}, you are…</p>
            <div className={'role' + (isImp ? ' imp' : '')} aria-live="polite">{isImp ? 'IMPOSTOR' : game.word}</div>
            <p>
              {isImp
                ? (game.hint ? `Category: ${game.catName}. Blend in and bluff.` : "You don't know the word. Blend in and bluff.")
                : 'Give a clue that proves you know it, without making it too easy.'}
            </p>
            <button className="primary full" onClick={next}>{last ? 'Hide and begin' : 'Hide and pass on'}</button>
          </>
        )}
      </div>
    </>
  );
}

function Discuss({ game, onReveal }) {
  return (
    <>
      <h2 style={{ marginTop: 8 }}>Discussion</h2>
      <div className="stage">
        <div className="big">{game.first}</div>
        <p>goes first. Take turns giving one clue each, then argue it out and vote.</p>
      </div>
      <button className="primary" onClick={onReveal}>Vote done, reveal</button>
    </>
  );
}

function Reveal({ game, onAgain, onSetup }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <h2 style={{ marginTop: 8 }}>The truth</h2>
      <div className="stage">
        {!open ? (
          <>
            <p>Everyone voted? Ready to see who it was?</p>
            <button className="primary full" onClick={() => setOpen(true)}>Reveal</button>
          </>
        ) : (
          <>
            <p>{game.impostors.length > 1 ? 'The impostors were' : 'The impostor was'}</p>
            <div className="big" style={{ color: 'var(--accent)' }}>{game.impostors.join(' & ')}</div>
            <p>The word was</p>
            <div className="big">{game.word}</div>
            <p>If the impostor survives the vote, let them guess the word for a last chance.</p>
          </>
        )}
      </div>
      {open && (
        <div className="col">
          <button className="primary" onClick={onAgain}>Play again, same players</button>
          <button onClick={onSetup}>Change setup</button>
        </div>
      )}
    </>
  );
}

export default function App() {
  const [screen, setScreen] = useState('setup');
  const [cfg, setCfg] = useState(null);
  const [game, setGame] = useState(null);
  const [round, setRound] = useState(0);
  const deal = c => { setCfg(c); setGame(newGame(c)); setRound(r => r + 1); setScreen('pass'); };

  return (
    <div className="app">
      {screen === 'setup' && <Setup onStart={deal} />}
      {screen === 'pass' && <Pass key={round} game={game} onDone={() => setScreen('discuss')} />}
      {screen === 'discuss' && <Discuss game={game} onReveal={() => setScreen('reveal')} />}
      {screen === 'reveal' && <Reveal game={game} onAgain={() => deal(cfg)} onSetup={() => setScreen('setup')} />}
    </div>
  );
}
