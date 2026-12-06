export const SPEED = { min: 60, max: 300, step: 5, initial: 140 };

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const countWords = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);

// Pixels per second that carries `distance` pixels past the reading line in the time
// it takes to say `words` at `wpm`. Speed therefore survives a change of text size.
export function pixelsPerSecond(distance, words, wpm) {
  if (distance <= 0 || words <= 0 || wpm <= 0) return 0;
  return distance / ((words / wpm) * 60);
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
