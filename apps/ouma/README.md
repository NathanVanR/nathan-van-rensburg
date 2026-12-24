# Speelkamer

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
from a solution, so it can always be won. A portrait screen gets a tower, seven tiles
wide, instead of the turtle, so the tiles are bigger. Wenk (hint), Skommel (reshuffle, which keeps the board winnable where it can) and Ontdoen (undo).

**Drie-drie** (`src/driedrie`, `#/drie-drie`). A messy heap of 90 picture tiles (ten pictures, nine of each) and six
slots. Tap a tile with nothing on it and it goes to a slot; three alike disappear. Covered tiles are not marked: seeing
what is open is part of the game, and a covered tile just shakes. Clear the heap to win. Six slots
full with no three is not the end: Skommel puts them back and mixes the heap, or Ontdoen takes back the last tile.
Every deal and every reshuffle can be won. Wenk lights up the nearest three. `KINDS` and `TILES` in `engine.js` set
how hard it is.

All three keep the game in progress in localStorage (keys start with `ouma.`).

## Seasons

`src/shared/season.js` works out the time of year: Christmas (all of December), Easter (the week before Good Friday to
Easter Monday) and Heritage Day (17 to 24 September, with a Voortrekker theme). It changes the colours, the card
backs, the greetings and the pictures in Drie-drie (`src/driedrie/Picture.jsx`). To see one early, open
`/ouma/?seisoen=paasfees` (or `erfenis`, `kersfees`, `gewoon`).

## Adding a game

Add a folder under `src/`, a route and a card in `src/App.jsx`, and its test file to `npm test`. Use
`shared/GameBar.jsx` for the header and the `.tools`, `.float` and `.win` styles in `styles.css`.

## PWA

It installs to the home screen and works offline. The service worker's scope is /ouma/, separate from the games
room's.

Updates arrive by themselves; nobody has to install anything. `src/shared/updates.js` looks for a new version when the
app opens, when it comes back to the front, and every half hour. It loads on the list of games, just after opening, or
when the app goes to the background or comes back, never in the middle of a game. `public/takeover.js` runs in the
service worker and reloads pages from before this existed.
