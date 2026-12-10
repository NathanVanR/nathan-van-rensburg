/* Storage is a convenience: it can be missing or full, so every call is guarded. */
export const load = (k, d) => { try { const v = localStorage.getItem('ouma.' + k); return v ? JSON.parse(v) : d; } catch { return d; } };
export const save = (k, v) => { try { localStorage.setItem('ouma.' + k, JSON.stringify(v)); } catch { /* ignore */ } };

export const isDecember = () => new Date().getMonth() === 11;
export const fmtTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* "10 Des" for a daily seed such as 20261210. */
export const fmtDaily = seed => {
  const d = new Date(Math.floor(seed / 10000), Math.floor(seed / 100) % 100 - 1, seed % 100);
  return d.toLocaleDateString('af-ZA', { day: 'numeric', month: 'short' });
};

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
