// The first-run tutorial: one short prompt at a time, moving on when the player has done it.
// Pure: `now` is what is happening on screen, `base` is how many items there were when it started.
export const STEPS = [
  { title: 'Pick something', text: 'Choose anything from the menu. Menu closed? Tap 🛠 Build.', done: (now, base) => now.placing || now.items > base },
  { title: 'Put it down', text: 'Drag it where you want it, then tap ✓ Build.', done: (now, base) => now.items > base },
  { title: 'Draw your walk', text: 'Tap ✕ to stop building, then tap 👣 Path.', done: (now) => now.drawing },
  { title: 'Lay the line', text: 'Tap the ground where the walk starts, then tap where it goes next.', done: (now) => now.points >= 2 },
  { title: 'Walk it', text: 'Tap 🚶 Walk it.', done: (now) => now.walking },
  { title: 'Look around', text: 'Drag to look around and use Pause to stop. Back to building whenever you like.', done: () => false },
];

// The step to show: never goes backwards, and skips anything already done.
export function advance(step, now, base) {
  let s = step;
  while (s < STEPS.length && STEPS[s].done(now, base)) s++;
  return s;
}
