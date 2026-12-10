/* Tile faces, drawn in a 30 x 40 box. Every suited tile also carries its number in the corner, so a match
   can be found without reading the Chinese characters. */

const BLUE = '#2f6aa8', GREEN = '#2f8a4f', RED = '#c0322b', INK = '#1d1d1d';
const ROWS = { 1: [1], 2: [1, 1], 3: [1, 1, 1], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [3, 2, 2], 8: [2, 2, 2, 2], 9: [3, 3, 3] };
const NUMERALS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const WINDS = { wE: ['東', 'O'], wS: ['南', 'S'], wW: ['西', 'W'], wN: ['北', 'N'] };
const FLOWER_COLOURS = ['#d9468f', '#e07a1f', '#8a4fc0', '#c0322b'];
const SEASON_COLOURS = ['#4e9a3a', '#e0a21f', '#b0602a', '#3a86c8'];
const CJK = "'Noto Sans CJK SC', 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei', sans-serif";

/* Centres of n items laid out in rows, inside the box below the corner number. */
function spots(n) {
  const rows = ROWS[n], out = [];
  const top = 9, bottom = 37, rh = (bottom - top) / rows.length;
  rows.forEach((count, r) => {
    for (let i = 0; i < count; i++) out.push([15 + (i - (count - 1) / 2) * (count === 3 ? 7.5 : 9), top + rh * (r + 0.5)]);
  });
  return out;
}

const Corner = ({ n, fill = INK }) => <text x="2.5" y="7.5" fontSize="6.5" fontWeight="700" fill={fill} fontFamily="system-ui, sans-serif">{n}</text>;

export default function Face({ kind }) {
  const s = kind[0], n = Number(kind.slice(1));
  let body;
  if (kind in WINDS) {
    body = <>
      <text x="15" y="29" fontSize="19" textAnchor="middle" fill={INK} fontFamily={CJK}>{WINDS[kind][0]}</text>
      <Corner n={WINDS[kind][1]} fill={BLUE} />
    </>;
  } else if (kind === 'dR' || kind === 'dG') {
    body = <text x="15" y="29" fontSize="21" textAnchor="middle" fontWeight="700" fill={kind === 'dR' ? RED : GREEN} fontFamily={CJK}>{kind === 'dR' ? '中' : '發'}</text>;
  } else if (kind === 'dW') {
    body = <rect x="7" y="9" width="16" height="23" rx="2" fill="none" stroke={BLUE} strokeWidth="2.4" />;
  } else if (s === 'd') {
    const r = n === 1 ? 8 : n <= 4 ? 5 : n <= 6 ? 4.2 : 3.5;
    body = <>
      {spots(n).map(([x, y], i) => {
        const c = n === 1 ? RED : [BLUE, GREEN, RED][i % 3];
        return <g key={i}><circle cx={x} cy={y} r={r} fill="none" stroke={c} strokeWidth={r * 0.42} /><circle cx={x} cy={y} r={r * 0.32} fill={c} /></g>;
      })}
      <Corner n={n} />
    </>;
  } else if (s === 'b') {
    const pts = spots(n), rows = ROWS[n].length;
    const h = Math.min(20, 26 / rows);
    body = <>
      {pts.map(([x, y], i) => {
        const red = (n === 1) || (n === 5 && i === 2) || (n === 7 && i === 1);
        const c = red ? RED : GREEN;
        return <g key={i}>
          <rect x={x - 1.8} y={y - h / 2} width="3.6" height={h} rx="1.6" fill={c} />
          <rect x={x - 2.3} y={y - 0.6} width="4.6" height="1.2" fill="#fbf4e2" opacity=".7" />
        </g>;
      })}
      <Corner n={n} />
    </>;
  } else if (s === 'c') {
    body = <>
      <text x="15" y="20" fontSize="12" textAnchor="middle" fill={INK} fontFamily={CJK}>{NUMERALS[n]}</text>
      <text x="15" y="35" fontSize="12" textAnchor="middle" fill={RED} fontFamily={CJK}>萬</text>
      <Corner n={n} fill={RED} />
    </>;
  } else if (s === 'f') {
    const c = FLOWER_COLOURS[n - 1];
    body = <>
      {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx="15" cy="15.5" rx="3.6" ry="6.2" fill={c} transform={`rotate(${a} 15 21)`} opacity=".9" />)}
      <circle cx="15" cy="21" r="3" fill="#f2c94c" />
      <path d="M15 27 Q14 33 15 37" stroke={GREEN} strokeWidth="1.6" fill="none" />
      <Corner n={n} fill={c} />
    </>;
  } else if (s === 's') {
    const c = SEASON_COLOURS[n - 1];
    body = <>
      {Array.from({ length: 8 }, (_, i) => i * 45).map(a => <rect key={a} x="14.2" y="8" width="1.6" height="5" rx=".8" fill={c} transform={`rotate(${a} 15 21)`} />)}
      <circle cx="15" cy="21" r="6" fill={c} />
      <Corner n={n} fill={c} />
    </>;
  }
  return <svg viewBox="0 0 30 40" aria-hidden="true">{body}</svg>;
}

const SUIT_NAMES = { d: 'sirkels', b: 'bamboes', c: 'karakters' };
const OTHER_NAMES = {
  wE: 'oostewind', wS: 'suidewind', wW: 'westewind', wN: 'noordewind',
  dR: 'rooi draak', dG: 'groen draak', dW: 'wit draak'
};
const SEASONS = ['lente', 'somer', 'herfs', 'winter'];

export const tileName = kind => {
  if (OTHER_NAMES[kind]) return OTHER_NAMES[kind];
  const n = Number(kind.slice(1));
  if (kind[0] === 'f') return 'blom ' + n;
  if (kind[0] === 's') return SEASONS[n - 1];
  return `${n} ${SUIT_NAMES[kind[0]]}`;
};
