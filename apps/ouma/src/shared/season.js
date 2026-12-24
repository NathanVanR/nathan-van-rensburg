/* The time of year. Everything seasonal (colours, greetings, card backs, the pictures in Drie-drie) asks here.

   kersfees   all of December
   paasfees   the week before Good Friday, to Easter Monday
   erfenis    the week before Heritage Day (24 September), and the day itself

   To look at a season early, open the app with ?seisoen=paasfees (or erfenis, kersfees, gewoon). */

/* Easter Sunday (Gregorian, the anonymous algorithm). */
export function easterSunday(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function seasonOn(date) {
  const y = date.getFullYear(), day = addDays(date, 0);
  if (day.getMonth() === 11) return 'kersfees';
  const easter = easterSunday(y);
  if (day >= addDays(easter, -9) && day <= addDays(easter, 1)) return 'paasfees';
  if (day.getMonth() === 8 && day.getDate() >= 17 && day.getDate() <= 24) return 'erfenis';
  return 'gewoon';
}

const NAMES = ['gewoon', 'kersfees', 'paasfees', 'erfenis'];
export function season() {
  const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('seisoen');
  return NAMES.includes(asked) ? asked : seasonOn(new Date());
}

const GREETINGS = { kersfees: 'Geseënde Kersfees', paasfees: 'Geseënde Paasfees', erfenis: 'Gelukkige Erfenisdag' };
export const greeting = () => GREETINGS[season()] || '';
export const winMessage = () => (greeting() ? `${greeting()}, jy het gewen!` : 'Jy het gewen!');
