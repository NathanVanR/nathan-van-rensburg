// Everything a player can build. Costs are in rand. w and d are footprint cells (a cell is 2 m).
// light/wow/fun feed the festival rating; food/market/act are guests served per night; spend is rand per guest.
// run is the running cost per night (power, staff). flat is how uneven the ground under it may be, in metres.

export const CATEGORIES = [
  { id: 'lights', name: 'Lights', icon: '✨' },
  { id: 'trees', name: 'Trees', icon: '🎄' },
  { id: 'food', name: 'Food', icon: '🍔' },
  { id: 'market', name: 'Market', icon: '🎁' },
  { id: 'fun', name: 'Fun', icon: '🎯' },
  { id: 'stage', name: 'Stage', icon: '🎺' },
  { id: 'dream', name: 'Dream big', icon: '🎡' },
  { id: 'services', name: 'Comfort', icon: '🚻' },
];

const I = (id, cat, name, icon, cost, w, d, blurb, s = {}) => ({ id, cat, name, icon, cost, w, d, blurb, flat: 1.2, light: 0, wow: 0, fun: 0, food: 0, market: 0, act: 0, spend: 0, toilets: 0, seats: 0, run: 0, ...s });

export const ITEMS = [
  // lights
  I('candycane', 'lights', 'Giant candy cane lamp', '🍬', 1800, 1, 1, 'Street-lamp tall candy cane, wrapped in lights.', { light: 3, wow: 0.5, run: 15, flat: 1.5 }),
  I('tunnel', 'lights', 'Light tunnel', '🌈', 38000, 2, 6, 'Walk through a colour-chasing tunnel of lights.', { light: 14, wow: 12, fun: 4, run: 260, flat: 1.0 }),
  I('santa', 'lights', 'Giant Santa', '🎅', 22000, 2, 2, 'A three metre Santa who waves at the whole lawn.', { light: 9, wow: 10, run: 90, flat: 1.0 }),
  I('reindeer', 'lights', 'Light-up reindeer', '🦌', 14000, 2, 2, 'Bigger than life, antlers and all.', { light: 7, wow: 6, run: 70, flat: 1.0 }),
  I('snowman', 'lights', 'Summer snowman', '⛄', 9000, 2, 2, 'It is 30 degrees. He has no idea.', { light: 5, wow: 4, run: 50, flat: 1.0 }),
  I('nutcracker', 'lights', 'Nutcracker soldier', '💂', 12000, 1, 1, 'Three metres tall and standing to attention.', { light: 5, wow: 6, run: 50, flat: 1.5 }),
  I('stringwarm', 'lights', 'String lights, warm white', '💡', 650, 1, 4, 'Eight metres of warm glow between two posts.', { light: 3, run: 10, flat: 2 }),
  I('stringmulti', 'lights', 'String lights, multicolour', '🎊', 750, 1, 4, 'Eight metres of colour-chasing bulbs.', { light: 3.5, run: 10, flat: 2 }),
  // trees
  I('tree_s', 'trees', 'Christmas tree, 4 m', '🌲', 6000, 2, 2, 'A cosy lit tree for a corner.', { light: 6, wow: 3, run: 40, flat: 1.0 }),
  I('tree_m', 'trees', 'Christmas tree, 7 m', '🎄', 22000, 3, 3, 'Tall enough to see from the road.', { light: 14, wow: 9, run: 110, flat: 1.0 }),
  I('tree_l', 'trees', 'Giant tree, 10 m, with star', '🌟', 95000, 4, 4, 'The big one. A huge star on top.', { light: 30, wow: 28, run: 300, flat: 0.8 }),
  // food
  I('roosterkoek', 'food', 'Roosterkoek stall', '🥖', 7500, 2, 2, 'Fire-grilled roosterkoek with mince, cheese or chutney.', { food: 280, spend: 55, run: 120 }),
  I('boerie', 'food', 'Boerewors rolls', '🌭', 6500, 2, 2, 'Proper boerie rolls with onions.', { food: 280, spend: 55, run: 110 }),
  I('hotdogs', 'food', 'Hot dogs', '🌭', 5500, 2, 2, 'Quick, cheap and always popular.', { food: 300, spend: 42, run: 100 }),
  I('burgers', 'food', 'Burger stall', '🍔', 8500, 2, 2, 'Big burgers, slower queue.', { food: 240, spend: 70, run: 130 }),
  I('coffee', 'food', 'Coffee and hot chocolate', '☕', 6500, 2, 2, 'For the parents. Barista on a trailer.', { food: 320, spend: 38, run: 110 }),
  I('slush', 'food', 'Slush puppies', '🧊', 5000, 2, 2, 'It is December in KZN. These will sell out.', { food: 360, spend: 30, run: 90 }),
  I('icecream', 'food', 'Ice cream', '🍦', 6000, 2, 2, 'Soft serve, with a flake.', { food: 300, spend: 35, run: 100 }),
  I('koeksisters', 'food', 'Koeksisters and milk tart', '🍩', 5500, 2, 2, 'Syrupy, sticky, local.', { food: 260, spend: 40, run: 90 }),
  I('candyfloss', 'food', 'Candy floss', '🍭', 4500, 2, 2, 'Pink clouds on a stick.', { food: 320, spend: 28, run: 80 }),
  // market
  I('craft', 'market', 'Handcrafted goods stall', '🧶', 3500, 2, 2, 'Local makers: candles, wood, wire and beads.', { market: 150, spend: 120, run: 40 }),
  I('chalet', 'market', 'Christmas market chalet', '🏠', 12000, 2, 3, 'A traditional wooden chalet with garlands.', { market: 200, spend: 90, light: 3, wow: 2, run: 80 }),
  I('postbox', 'market', 'Letters to Santa postbox', '📮', 4000, 1, 1, 'Children post their wish lists. Santa replies.', { light: 2, wow: 2, fun: 3, run: 20, flat: 1.5 }),
  I('grotto', 'market', "Santa's grotto", '🛋️', 58000, 4, 4, 'Sit on his lap with the elves all around.', { fun: 18, wow: 10, light: 6, act: 140, spend: 40, run: 220, flat: 0.8 }),
  I('gingerbread', 'market', 'Life-size gingerbread house', '🏡', 82000, 3, 3, 'Gumdrops, icing and a door you can walk through.', { wow: 16, light: 8, fun: 6, run: 120, flat: 0.8 }),
  // fun
  I('bull', 'fun', 'Mechanical bull', '🐂', 38000, 4, 4, 'Padded arena. Crowd favourite.', { fun: 16, act: 160, spend: 25, run: 160, flat: 0.6 }),
  I('watergun', 'fun', 'Water gun fight', '💦', 24000, 5, 5, 'Two teams, one hot evening.', { fun: 14, act: 220, spend: 20, run: 130, flat: 0.6 }),
  I('axe', 'fun', 'Axe throwing', '🪓', 30000, 3, 4, 'Safe lanes, real thuds.', { fun: 12, act: 90, spend: 45, run: 140, flat: 0.6 }),
  // stage
  I('stage', 'stage', 'Stage', '🎤', 64000, 6, 4, 'Local bands, brass bands and carol services.', { fun: 20, wow: 8, light: 6, act: 500, spend: 0, run: 300, flat: 0.5 }),
  // dream
  I('sleigh', 'dream', 'Sleigh ride with a real reindeer', '🛷', 72000, 8, 5, 'Not realistic. Will look incredible.', { dream: 1, fun: 12, wow: 14, act: 250, spend: 35, run: 380, flat: 0.8 }),
  I('carousel', 'dream', 'Carousel', '🎠', 160000, 6, 6, 'Brass poles, painted horses.', { dream: 1, fun: 14, wow: 16, light: 10, act: 300, spend: 25, run: 350, flat: 0.5 }),
  I('wheel', 'dream', 'Ferris wheel', '🎡', 420000, 8, 8, 'The organisers do not have one. Yet.', { dream: 1, fun: 20, wow: 40, light: 22, act: 400, spend: 35, run: 600, flat: 0.5 }),
  // comfort
  I('toilets', 'services', 'Toilet block', '🚻', 14000, 2, 3, 'Everybody needs one eventually.', { toilets: 500, run: 150, flat: 0.8 }),
  I('bench', 'services', 'Bench', '🪑', 900, 1, 1, 'A place to sit and eat the koeksisters.', { seats: 1, flat: 1.5 }),
];

export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const FOOD_IDS = ITEMS.filter((i) => i.cat === 'food').map((i) => i.id);

// Things already on the real property.
export const EXISTING = [{ id: 'putt', name: 'Putt-putt course', fun: 8, wow: 1, light: 0, act: 120, spend: 20 }];
