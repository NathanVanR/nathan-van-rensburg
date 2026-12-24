import { season } from '../shared/season.js';

/* The ten pictures for each season, as [Afrikaans name, picture]. A picture is an emoji, or a drawing in a 48 x 48
   box where no emoji exists. Within a season they differ in both shape and colour, so they are easy to tell apart.
   A tile only knows its number, so a game in progress simply changes pictures when the season does. */

const wheel = (cx, cy, r, w = 2.4) => (
  <g stroke="#6b3f1d" strokeWidth={w} fill="none">
    <circle cx={cx} cy={cy} r={r} />
    {[0, 45, 90, 135].map(a => <line key={a} x1={cx - r} y1={cy} x2={cx + r} y2={cy} transform={`rotate(${a} ${cx} ${cy})`} strokeWidth={w * 0.7} />)}
    <circle cx={cx} cy={cy} r={r * 0.24} fill="#6b3f1d" />
  </g>
);

const egg = <>
  <defs><clipPath id="egg"><path d="M24 3C34 3 41 18 41 28a17 17 0 0 1-34 0C7 18 14 3 24 3Z" /></clipPath></defs>
  <g clipPath="url(#egg)">
    <rect width="48" height="48" fill="#35b0c9" />
    <rect y="14" width="48" height="8" fill="#ffd84d" />
    <path d="M0 29l6-5 6 5 6-5 6 5 6-5 6 5 6-5 6 5v7H0Z" fill="#ef5b9c" />
    {[12, 20, 28, 36].map(x => <circle key={x} cx={x} cy="40" r="2" fill="#fff" />)}
    {[17, 24, 31].map(x => <circle key={x} cx={x} cy="18" r="1.8" fill="#ef5b9c" />)}
  </g>
</>;
const bun = <>
  <path d="M4 30C4 16 13 9 24 9s20 7 20 21c0 7-5 9-20 9S4 37 4 30Z" fill="#b5652a" />
  <path d="M7 26C9 16 16 12 24 12s14 4 17 12c-5-5-11-7-17-7S12 20 7 26Z" fill="#d58a45" />
  <path d="M21 9.300h6V39h-6ZM4.200 25h39.600v6H4.200Z" fill="#fff3d6" />
</>;
const wagon = <>
  <path d="M5 27C3 12 9 6 24 6s21 6 19 21Z" fill="#fdf6e6" stroke="#a89470" strokeWidth="1.500" />
  <path d="M15 26C13 14 15 8 18 6.500M33 26c2-12 0-18-3-19.500M24 26V6" stroke="#c9b68f" strokeWidth="1.500" fill="none" />
  <path d="M3 26h42l-3 8H6Z" fill="#2f7d4a" />
  {wheel(13, 37, 7.500)}{wheel(35, 37, 7.500)}
</>;
const bonnet = <>
  <path d="M27 33c-1 5-4 8-3 13M31 33c1 5 5 7 5 12" stroke="#e0558a" strokeWidth="3" fill="none" strokeLinecap="round" />
  <path d="M25 6C38 3 46 12 45 23c0 5-2 9-1 14-6-1-13-2-19-4Z" fill="#5b8bd6" stroke="#345e9f" strokeWidth="1.500" />
  <path d="M27 4C18 1 7 5 3 13c4 2 6 6 7 11 1 6 5 10 12 11 4 0 6-1 6-1C25 25 24 14 27 4Z" fill="#a9c8f5" stroke="#345e9f" strokeWidth="1.500" />
  <path d="M20 5c-3 9-2 20 3 29M12 7c-1 5 0 11 3 22" stroke="#345e9f" strokeWidth="1.200" fill="none" />
  <path d="M27 4c-3 10-2 21 1 30" stroke="#e0558a" strokeWidth="3.500" fill="none" />
  {[[34, 11], [40, 16], [33, 20], [40, 25], [34, 29]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="1.600" fill="#fff" />)}
</>;
const pot = <>
  <path d="M9 18C9 4 39 4 39 18" fill="none" stroke="#555" strokeWidth="2.500" />
  <path d="M13 38l-3 7M35 38l3 7M24 40v6" stroke="#222" strokeWidth="4" strokeLinecap="round" />
  <path d="M7 20c-4 12 4 22 17 22s21-10 17-22Z" fill="#2e2e33" />
  <path d="M12 25c-1 6 1 10 5 13" stroke="#77777f" strokeWidth="2.500" fill="none" strokeLinecap="round" />
  <rect x="4" y="16" width="40" height="5" rx="2.500" fill="#45454d" /><circle cx="24" cy="13.500" r="3" fill="#45454d" />
</>;
const shoe = <>
  <path d="M8 10c5 2 10 2 15 0 1 8 5 12 13 14 6 1.500 9 5 9 11H5C4 26 6 18 8 10Z" fill="#c98d4e" />
  <path d="M3 34h43v3c0 2-1 3-3 3H6c-2 0-3-1-3-3Z" fill="#6b3f1d" />
  <path d="M22 18l7-3M25 22l6-4M29 25l5-5" stroke="#fff3d6" strokeWidth="2.400" strokeLinecap="round" />
  <path d="M8 31h34" stroke="#8d5a2a" strokeWidth="1.300" strokeDasharray="3 2" />
</>;
const lantern = <>
  <path d="M14 14C14 0 34 0 34 14" fill="none" stroke="#8c2a1f" strokeWidth="2.500" />
  <path d="M17 13h14l3 6H14ZM12 38h24l2 7H10Z" fill="#c73a2b" />
  <path d="M15 19h18c3 7 3 13 0 19H15c-3-6-3-12 0-19Z" fill="#ffe9a0" stroke="#c73a2b" strokeWidth="2" />
  <path d="M24 22c5 6 5 8 4 11a4.200 4.200 0 0 1-8 0c-1-3 0-5 4-11Z" fill="#f28a1c" />
</>;
const protea = <>
  <path d="M24 34v13" stroke="#3f7d3a" strokeWidth="5" />
  <path d="M23 46C11 47 4 42 2 34c9-1 17 3 21 12ZM25 46c12 1 19-4 21-12-9-1-17 3-21 12Z" fill="#4f9a48" />
  {[-50, 50, -34, 34, -18, 18, 0].map(a => <path key={a} d="M24 38C19 30 19 14 24 4c5 10 5 26 0 34Z" transform={`rotate(${a} 24 38)`} fill={Math.abs(a) > 40 ? '#b92a62' : Math.abs(a) > 25 ? '#d6427c' : '#ee7aa6'} stroke="#97204f" strokeWidth=".8" />)}
  <path d="M12 33c0-9 5-15 12-15s12 6 12 15c-2 5-6 7-12 7s-10-2-12-7Z" fill="#fff1dc" stroke="#d9a18a" />
  {[-24, -12, 0, 12, 24].map(a => <path key={a} d="M24 38V21" transform={`rotate(${a} 24 40)`} stroke="#d9a18a" strokeWidth="1.400" />)}
  {[-26, -13, 0, 13, 26].map(a => <circle key={a} cx="24" cy="20.500" r="2" transform={`rotate(${a} 24 40)`} fill="#c2577d" />)}
</>;

const THEMES = {
  gewoon: [
    ['aarbei', '🍓'], ['sonneblom', '🌻'], ['skoenlapper', '🦋'], ['olifant', '🐘'], ['skilpad', '🐢'],
    ['druiwe', '🍇'], ['piesang', '🍌'], ['koek', '🍰'], ['vis', '🐠'], ['huis', '🏠']
  ],
  kersfees: [
    ['kersboom', '🎄'], ['ster', '⭐'], ['Kersvader', '🎅'], ['klokkie', '🔔'], ['geskenk', '🎁'],
    ['sneeuman', '⛄'], ['takbok', '🦌'], ['engel', '👼'], ['sneeuvlok', '❄️'], ['kers', '🕯️']
  ],
  paasfees: [
    ['paaseier', egg], ['hasie', '🐰'], ['tulp', '🌷'], ['kuiken', '🐣'], ['kerk', '⛪'],
    ['lam', '🐑'], ['paasbolletjie', bun], ['skoenlapper', '🦋'], ['wortel', '🥕'], ['madeliefie', '🌼']
  ],
  erfenis: [
    ['ossewa', wagon], ['protea', protea], ['potjie', pot], ['kappie', bonnet], ['lantern', lantern],
    ['os', '🐂'], ['velskoen', shoe], ['wawiel', <>{wheel(24, 24, 20, 4)}</>], ['mielie', '🌽'], ['kampvuur', '🔥']
  ]
};

export const pictureName = kind => THEMES[season()][kind][0];

export default function Picture({ kind }) {
  const art = THEMES[season()][kind][1];
  return <span className="picture">{typeof art === 'string' ? art : <svg viewBox="0 0 48 48">{art}</svg>}</span>;
}
