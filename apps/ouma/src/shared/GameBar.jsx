import { fmtTime, plural } from './util.js';

/* The strip at the top of every game: back to the Speel Kamer, the game's name and deal, moves and time. */
export default function GameBar({ title, sub, moves, movesLabel = ['skuif', 'skuiwe'], time, onExit }) {
  return (
    <header className="bar">
      <div className="left">
        <button className="back" onClick={onExit} aria-label="Terug na die Speel Kamer">←</button>
        <div className="title">
          <h1>{title}</h1>
          <small>{sub}</small>
        </div>
      </div>
      <div className="stats" aria-live="off">
        <span>{plural(moves, ...movesLabel)}</span>
        <span><b>{fmtTime(time)}</b></span>
      </div>
    </header>
  );
}
