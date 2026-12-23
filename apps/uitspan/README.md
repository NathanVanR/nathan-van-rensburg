# Uitspan

A phone-first settlement builder at natevr.net/uitspan. Three ox-wagons stop beside a river in the Utrecht district in 1850, and grow into a town over five ages. No combat.

The valley is imagined. The region was not empty: Hlubi, Zulu and other communities lived in and used it, and in the game they are neighbours you trade and make agreements with.

## Run it

```
npm install
npm run dev     # http://127.0.0.1:5604
npm test        # engine tests and four full bot playthroughs, side by side
npm run build
```

## How it is built

- `src/engine/` is plain JavaScript with no DOM and no three.js. `data.js` holds every number (goods, buildings, crops, tech, trade), so balance is one file. `map.js` is the valley. `sim.js` is the settlement: people, seasons, trade and chance. `src/audio/` is the music: `tunes.js` holds original tunes as text, and `music.js` plays them with instruments made in the browser. `road.js` is everything that travels: visiting traders, and wagons sent to Pietermaritzburg or Port Natal. `folk.js` is families: skills, tempers, wants, and stories whose results come back later through `s.later`. `firebreak.js` is the standing job of keeping bare earth round the village. `crisis.js` is the dangers you act in (fire, locusts, lions, flood). `chronicle.js` writes the town's history and names each year. `nav.js` is route-finding. `bot.js` is a simple player that proves the game can be won.
- `src/three/` draws it. `kit.js` merges each model into one or two meshes, `models.js` has one builder per building, `land.js` is terrain and plants, `life.js` is people, animals and smoke, `dangers.js` is flames, locusts, lions and flood water, `world.js` is camera, input and daylight.
- `src/App.jsx` is the interface.

Updates: the game opens from its stored copy, so it works without internet. `src/updates.js` looks for a new version on opening and on coming back to the front, reloads on the title screen, and offers a button during play. `public/takeover.js` runs in the service worker and reloads pages too old to know this. The menu and title screen show the version.

The whole game state is JSON and is saved in the browser under `uitspan.save`. If the shape of the state changes, raise `v` in `newGame` and in `load`.

One month is 40 seconds at normal speed. After changing numbers in `data.js`, run the tests: the bot must still reach a town. `play(seed, 14, null, true)` plays without looking after families or dangers, and should do clearly worse.
