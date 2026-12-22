# Build your LIGGIEfees

A phone-first game at natevr.net/liggiefeesgame. Players lay out their own LIGGIEfees on the real Grace Community Church property on Memel Rd, Newcastle KZN, then take a night-time walk through it.

It is for fun and hype. Layouts are not the plan for the real event.

## Run it

```
npm install
npm run dev     # http://127.0.0.1:5603
npm test        # engine tests (node --test)
npm run build
```

## How it is built

- `src/engine/` is plain JavaScript with no DOM and no three.js. `map.js` is the property (boundary, buildings, car park levels, bank, trees, height field), `catalog.js` is everything you can build, `game.js` is placement, money and scoring, `path.js` is the walking line players draw, `walkers.js` is how guests find their way, `tutorial.js` is the first-run prompts. All of it is unit-tested.
- `src/three/` draws it: `world.js` (renderer, camera, input, walkthrough), `scenery.js` (ground, buildings, trees, gate, putt-putt), `models.js` (one builder per attraction), `crowd.js` (guests that walk between attractions), `kit.js` (materials, textures, string lights).
- `src/App.jsx` is the React interface. React only draws the interface; the game does not live in React state beyond the layout.

## The map

The outline, buildings and levels were traced by hand from a satellite screenshot (about 0.392 m per pixel) and checked by the organisers. Ground heights are estimates: a flat lawn terrace, a car park in three levels, and a steep bank between them. Replace the numbers in `map.js` when there is real survey data.

One world unit is one metre for attractions and visitors. The property itself is drawn at `SCALE` (0.6) of life size so it does not feel empty. The placement grid is 2 m.
