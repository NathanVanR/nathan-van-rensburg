# Speel Kamer

A small games room in Afrikaans, served at natevr.net/ouma/. React and Vite, no backend. It is separate from the
games room at /games. Each game lives in its own folder under `src/` and has its own hash route.

```
npm ci
npm run dev     # http://localhost:5602
npm test
npm run build
```

## Games

**Solitaire** (`src/solitaire`, `#/solitaire`). Klondike. Tap a card and it moves to its best spot: a foundation first,
then a column. Tap it again straight away to try the next spot. Or drag a card, or a run from a column: it drops on
the legal pile it overlaps most and slides back anywhere else. Draw 1 or 3, a daily deal, undo up to 300 moves, and
"Speel klaar" once every card is face up.

**Mahjong** (`src/mahjong`, `#/mahjong`). Mahjong solitaire on the classic turtle (144 tiles). Tap two free tiles of the
same kind to take them off; any two flowers match, and so do any two seasons. A tile is free when nothing lies on it
and its left or right side is open; tiles that are not free are drawn slightly darker. Every deal is built backwards
from a solution, so it can always be won. On a portrait screen the turtle is dealt on its side so the tiles are
bigger. Wenk (hint), Skommel (reshuffle, which keeps the board winnable where it can) and Ontdoen (undo).

Both keep the game in progress in localStorage (keys start with `ouma.`). In December the card backs turn red and the
messages say Geseënde Kersfees.

## Adding a game

Add a folder under `src/`, a route and a card in `src/App.jsx`, and its test file to `npm test`. Use
`shared/GameBar.jsx` for the header and the `.tools`, `.float` and `.win` styles in `styles.css`.

## PWA

It installs to the home screen and works offline. The service worker's scope is /ouma/, separate from the games
room's. Updates install in the background and take over on the next launch.
