import { useEffect, useState } from 'react';
import Solitaire from './solitaire/Solitaire.jsx';
import Mahjong from './mahjong/Mahjong.jsx';
import DrieDrie from './driedrie/DrieDrie.jsx';
import Picture from './driedrie/Picture.jsx';
import { season, greeting } from './shared/season.js';
import { onUpdate, untouched } from './shared/updates.js';

/* The Speelkamer: a list of games, each on its own hash route (#/solitaire, #/mahjong, #/drie-drie).
   To add a game, add its folder under src/, a route below, and a card in GAMES. */

const useRoute = () => {
  const read = () => location.hash.replace(/^#/, '') || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const f = () => setRoute(read());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return route;
};
const navigate = p => { location.hash = p; window.scrollTo(0, 0); };
const home = () => navigate('/');

const GAMES = [
  {
    path: '/solitaire',
    name: 'Solitaire',
    blurb: 'Klondike. Tik of sleep die kaarte. Elke dag ’n nuwe spel.',
    art: (
      <svg viewBox="0 0 92 92" aria-hidden="true">
        <rect width="92" height="92" rx="16" fill="#14402c" />
        <g transform="rotate(-12 46 52)"><rect x="18" y="18" width="38" height="54" rx="5" fill="var(--back-b)" stroke="#fbf7ec" strokeWidth="2.5" /></g>
        <g transform="rotate(8 46 52)">
          <rect x="34" y="20" width="38" height="54" rx="5" fill="#fbf7ec" />
          <text x="39" y="34" fontFamily="Georgia, serif" fontWeight="700" fontSize="12" fill="#c0322b">A</text>
          <text x="53" y="60" fontFamily="Georgia, serif" fontSize="22" fill="#c0322b" textAnchor="middle">♥</text>
        </g>
      </svg>
    )
  },
  {
    path: '/mahjong',
    name: 'Mahjong',
    blurb: 'Pas die teëls twee-twee af tot die tafel leeg is.',
    art: (
      <svg viewBox="0 0 92 92" aria-hidden="true">
        <rect width="92" height="92" rx="16" fill="#14402c" />
        {[[14, 40], [40, 40], [27, 22]].map(([x, y], i) => (
          <g key={i}>
            <rect x={x + 3} y={y + 3} width="30" height="38" rx="4" fill="#b9a57d" />
            <rect x={x} y={y} width="30" height="38" rx="4" fill="#fbf4e2" stroke="#d8c8a2" />
          </g>
        ))}
        <text x="42" y="50" fontSize="20" fill="#c0322b" textAnchor="middle" fontWeight="700">中</text>
        <circle cx="29" cy="64" r="5" fill="none" stroke="#2f6aa8" strokeWidth="2.5" />
        <circle cx="55" cy="64" r="5" fill="none" stroke="#2f8a4f" strokeWidth="2.5" />
      </svg>
    )
  },
  {
    path: '/drie-drie',
    name: 'Drie-drie',
    blurb: 'Vat drie van dieselfde prentjie tot die hoop skoon is.',
    art: (
      <span className="art-threes" aria-hidden="true">
        {[0, 1, 2].map(i => <span key={i}><Picture kind={0} /></span>)}
      </span>
    )
  }
];

export default function App() {
  const route = useRoute();
  const now = season();
  useEffect(() => {
    document.documentElement.dataset.season = now;
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--felt-dark').trim();
  }, [now]);

  // A new version loads itself where nobody is in the middle of a move: here on the list of games, just after
  // the app is opened, or while it is in the background. Games are saved, so they carry on where they were.
  const [fresh, setFresh] = useState(false);
  useEffect(() => onUpdate(() => setFresh(true)), []);
  useEffect(() => {
    if (!fresh) return;
    const playing = GAMES.some(g => route.startsWith(g.path));
    if (!playing || untouched() || document.hidden) { location.reload(); return; }
    const f = () => location.reload();
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [fresh, route]);

  if (route.startsWith('/solitaire')) return <Solitaire onExit={home} />;
  if (route.startsWith('/mahjong')) return <Mahjong onExit={home} />;

  if (route.startsWith('/drie-drie')) return <DrieDrie onExit={home} />;

  return (
    <div className="hub">
      {now !== 'gewoon' && <div className="garland" aria-hidden="true">{[0, 1, 2, 3, 4].map(k => <Picture key={k} kind={k} />)}</div>}
      <h1>Speelkamer</h1>
      <p className="lead">{greeting() && greeting() + '! '}Kies ’n speletjie.</p>
      <div className="game-list">
        {GAMES.map(g => (
          <button key={g.path} className="game-card" onClick={() => navigate(g.path)}>
            {g.art}
            <span><b>{g.name}</b><small>{g.blurb}</small></span>
          </button>
        ))}
      </div>
      <p className="hub-foot">Jou spel word gestoor. Werk ook sonder internet.</p>
    </div>
  );
}
