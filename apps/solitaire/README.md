# Solitaire

Klondike, served at natevr.net/solitaire/. React and Vite, no backend. Separate from the games room.

```
npm ci
npm run dev     # http://localhost:5602
npm test
npm run build
```

## Playing

Tap a card and it moves to its best spot: a foundation first, then a column. Tap it again straight away to try the
next spot instead. Or drag it: a card, or a run from a column, drops on the legal pile it overlaps most and slides back
anywhere else. Tap the stock to draw; tap the empty stock to turn the waste back over. When every card is face up,
"Finish the game" plays the rest home.

The daily deal is the same for everyone on a given day (seeded by the date). Draw 1 or 3; switching restarts the deal.
Undo goes back up to 300 moves. The game in progress is kept in localStorage. In December the card backs turn red.

It is a PWA: it installs to the home screen and works offline. The service worker's scope is /solitaire/, separate from
the games room's. Updates install in the background and take over on the next launch.

Keys: Space or D draws, U or Ctrl+Z undoes.

## Code

`src/engine.js` holds the rules as pure functions (deal, move, draw, legal destinations, auto finish, stuck check) and
is covered by `src/engine.test.js`. `src/App.jsx` lays all 52 cards out in one absolutely positioned layer, so a move
is a change of position and CSS animates it.
