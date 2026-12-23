// Everything that can be gathered, built, learned and traded. Numbers live here so balance is one file.
export const MONTH = 40;            // seconds of game time in a month
export const MONTHS = ['September', 'October', 'November', 'December', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August'];
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const START_YEAR = 1850;

// val: worth in rixdollars. food: can be eaten.
export const RES = {
  veg: { name: 'Vegetables', em: '🥕', val: 0.5, food: 1 }, eggs: { name: 'Eggs', em: '🥚', val: 0.6, food: 1 }, meat: { name: 'Meat and biltong', em: '🥩', val: 0.9, food: 1 },
  maize: { name: 'Maize', em: '🌽', val: 0.5, food: 1 }, dairy: { name: 'Milk and butter', em: '🧈', val: 0.8, food: 1 }, fruit: { name: 'Peaches', em: '🍑', val: 0.7, food: 1 },
  meal: { name: 'Maize meal', em: '🥣', val: 0.6, food: 1 }, bread: { name: 'Bread flour', em: '🍞', val: 0.9, food: 1 },
  timber: { name: 'Timber', em: '🪵', val: 0.5 }, reeds: { name: 'Reeds', em: '🌾', val: 0.3 }, stone: { name: 'Stone', em: '🪨', val: 0.5 }, clay: { name: 'Clay', em: '🧱', val: 0.4 },
  hides: { name: 'Hides', em: '🟤', val: 1.6 }, wool: { name: 'Wool', em: '🐑', val: 1.3 }, fodder: { name: 'Fodder', em: '🌿', val: 0.2 }, wheat: { name: 'Wheat', em: '🌱', val: 0.7 },
  iron: { name: 'Iron', em: '⛓️', val: 2.4 }, coal: { name: 'Coal', em: '⚫', val: 0.8 }, tools: { name: 'Tools', em: '🔨', val: 2.5 },
  leather: { name: 'Leather and veldskoene', em: '👞', val: 3 }, cloth: { name: 'Cloth', em: '🧵', val: 3.5 }, brandy: { name: 'Peach brandy', em: '🥃', val: 3.5 }, beer: { name: 'Beer', em: '🍺', val: 2.2 }, carts: { name: 'New wagons', em: '🛞', val: 16 },
  coffee: { name: 'Coffee and sugar', em: '☕', val: 2.6 },
};
export const FOODS = Object.keys(RES).filter((r) => RES[r].food);

export const AGES = [
  { name: 'Outspan', line: 'The wagons stop, and the oxen are unyoked.', needs: { hut: 3, food: 60, pop: 12 } },
  { name: 'Farmstead', line: 'Herds in the kraal and iron on the anvil.', needs: { winters: 1, pop: 18, beasts: 12 } },
  { name: 'Settlement', line: 'Clay walls, tanned leather, and a road for traders.', needs: { pop: 28, trades: 4, clayhouse: 2, tannery: 1 } },
  { name: 'Village', line: 'A church bell, a school bell, and a millstone turning.', needs: { pop: 40, quality: 55, church: 1, school: 1 } },
  { name: 'Town', line: 'Stone streets. Somebody has asked for a mayor.', needs: { pop: 55, quality: 75, townhall: 1, tech: 'charter' } },
];

// cost: goods. bt: worker-seconds to build. w,d: grid squares. slots: jobs.
export const CATS = [['home', '🛖', 'Homes'], ['land', '🌽', 'Land'], ['gather', '🪓', 'Gather'], ['craft', '🔨', 'Craft'], ['town', '⛪', 'Town']];
export const BLD = {
  camp: { name: 'Wagon camp', em: '⛺', cat: null, age: 0, w: 4, d: 4, cost: {}, bt: 1, store: 1, desc: 'Your wagons and cooking fire. Goods are stored here.' },
  hut: { name: 'Hartbeeshuisie', em: '🛖', cat: 'home', age: 0, w: 3, d: 2, cost: { timber: 10, reeds: 8 }, bt: 26, beds: 4, comfort: 0.45, desc: 'A-shaped home of poles, reeds and thatch. Sleeps 4.' },
  clayhouse: { name: 'Clay house', em: '🏠', cat: 'home', age: 2, w: 3, d: 3, cost: { timber: 14, clay: 24, reeds: 10 }, bt: 50, beds: 6, comfort: 0.78, desc: 'Thick clay walls and a proper hearth. Sleeps 6.' },
  stonehouse: { name: 'Stone house', em: '🏡', cat: 'home', age: 3, tech: 'masonry', w: 4, d: 3, cost: { timber: 20, stone: 40, clay: 10 }, bt: 80, beds: 8, comfort: 1, desc: 'Gables and a stoep. Sleeps 8 in comfort.' },
  well: { name: 'Well', em: '🪣', cat: 'home', age: 1, w: 1, d: 1, cost: { stone: 14, timber: 4 }, bt: 30, desc: 'Clean water for homes that are far from the river.' },

  veg: { name: 'Vegetable patch', em: '🥕', cat: 'land', age: 0, w: 3, d: 2, cost: { timber: 4 }, bt: 14, slots: 1, kind: 'field', walk: 1, crop: 'veg', desc: 'Pumpkins and beans. Two crops a year, from August to May.' },
  maize: { name: 'Maize field', em: '🌽', cat: 'land', age: 0, w: 5, d: 4, cost: { timber: 8 }, bt: 24, slots: 2, kind: 'field', walk: 1, crop: 'maize', desc: 'Plant from September to December, harvest in autumn. Stalks become fodder.' },
  coop: { name: 'Chicken run', em: '🐔', cat: 'land', age: 0, w: 2, d: 2, cost: { timber: 8, reeds: 4 }, bt: 18, slots: 1, kind: 'herd', beast: 'chicken', start: 5, cap: 12, time: 8, give: { eggs: 7 }, desc: 'Eggs all year round.' },
  goats: { name: 'Goat kraal', em: '🐐', cat: 'land', age: 1, w: 3, d: 3, cost: { timber: 12 }, bt: 26, slots: 1, kind: 'herd', beast: 'goat', start: 6, cap: 14, time: 9, give: { dairy: 4 }, cull: { meat: 5, hides: 1 }, eats: 0.12, desc: 'Hardy animals. Milk, meat and hides on little fodder.' },
  sheep: { name: 'Sheep kraal', em: '🐑', cat: 'land', age: 1, w: 4, d: 3, cost: { timber: 14, stone: 8 }, bt: 34, slots: 1, kind: 'herd', beast: 'sheep', start: 8, cap: 20, time: 9, give: { wool: 4 }, cull: { meat: 6, hides: 1 }, eats: 0.16, desc: 'Wool and mutton.' },
  cattle: { name: 'Cattle kraal', em: '🐄', cat: 'land', age: 1, w: 4, d: 4, cost: { timber: 14, stone: 16 }, bt: 44, slots: 2, kind: 'herd', beast: 'cattle', start: 5, cap: 16, time: 9, give: { dairy: 5 }, cull: { meat: 14, hides: 3 }, eats: 0.35, desc: 'Milk, beef and hides, and the oxen that pull the plough.' },
  wheat: { name: 'Wheat field', em: '🌱', cat: 'land', age: 2, w: 5, d: 4, cost: { timber: 8 }, bt: 24, slots: 2, kind: 'field', walk: 1, crop: 'wheat', desc: 'Sow from March to June, harvest from October. Must be milled.' },
  orchard: { name: 'Peach orchard', em: '🍑', cat: 'land', age: 2, w: 4, d: 4, cost: { timber: 16 }, bt: 34, slots: 1, kind: 'field', walk: 1, crop: 'fruit', desc: 'Bears fruit every summer once the trees have settled.' },

  wood: { name: 'Woodcutters', em: '🪓', cat: 'gather', age: 0, w: 2, d: 2, cost: { timber: 4 }, bt: 12, slots: 3, kind: 'gather', node: 'tree', take: 5, time: 6, desc: 'Fell trees nearby. Build it close to the trees.' },
  reed: { name: 'Reed cutters', em: '🌾', cat: 'gather', age: 0, w: 2, d: 2, cost: { timber: 4 }, bt: 12, slots: 2, kind: 'gather', node: 'reeds', take: 6, time: 5, desc: 'Cut reeds for thatch. Build it near the river.' },
  hunt: { name: 'Hunting camp', em: '🦌', cat: 'gather', age: 0, w: 2, d: 2, cost: { timber: 6 }, bt: 14, slots: 2, kind: 'gather', node: 'game', take: 1, give: { meat: 6, hides: 1 }, time: 7, desc: 'Blesbok for meat and hides. Take too many and the herds run out.' },
  store: { name: 'Storehouse', em: '📦', cat: 'gather', age: 0, w: 3, d: 2, cost: { timber: 18, reeds: 6 }, bt: 30, store: 1, desc: 'Holds 120 more of everything and saves walking.' },
  quarry: { name: 'Stone quarry', em: '⛏️', cat: 'gather', age: 1, w: 2, d: 2, cost: { timber: 8 }, bt: 18, slots: 3, kind: 'gather', node: 'stone', take: 5, time: 7, desc: 'Break stone. Build it near an outcrop.' },
  claypit: { name: 'Clay pit', em: '🧱', cat: 'gather', age: 1, w: 2, d: 2, cost: { timber: 8 }, bt: 18, slots: 2, kind: 'gather', node: 'clay', take: 6, time: 6, desc: 'Dig clay for walls. Build it near the clay banks.' },
  coalpit: { name: 'Coal digging', em: '⚫', cat: 'gather', age: 2, w: 2, d: 2, cost: { timber: 12, stone: 6 }, bt: 24, slots: 2, kind: 'gather', node: 'coal', take: 5, time: 7, desc: 'Coal lies near the surface here. It saves firewood too.' },

  forge: { name: 'Field forge', em: '🔥', cat: 'craft', age: 1, w: 2, d: 2, cost: { timber: 10, hides: 2 }, bt: 24, slots: 1, kind: 'craft', recipes: [{ in: { iron: 1, timber: 1 }, out: { tools: 3 }, time: 9 }], desc: 'Bellows and an anvil. Reforges scrap iron into tools.' },
  smithy: { name: 'Smithy', em: '⚒️', cat: 'craft', age: 2, w: 3, d: 2, cost: { timber: 14, stone: 20, iron: 3 }, bt: 44, slots: 2, kind: 'craft', recipes: [{ in: { iron: 1, coal: 1, timber: 1 }, out: { tools: 6 }, time: 9 }], desc: 'A coal hearth gets twice the tools from the same iron.' },
  tannery: { name: 'Tannery', em: '👞', cat: 'craft', age: 2, w: 3, d: 2, cost: { timber: 14, clay: 8, stone: 6 }, bt: 36, slots: 1, kind: 'craft', recipes: [{ in: { hides: 2 }, out: { leather: 2 }, time: 10 }], desc: 'Turns hides into leather and veldskoene.' },
  horsemill: { name: 'Horse mill', em: '🐴', cat: 'craft', age: 2, w: 3, d: 3, cost: { timber: 18, stone: 16 }, bt: 46, slots: 1, kind: 'craft', recipes: [{ in: { wheat: 4 }, out: { bread: 6 }, time: 9 }, { in: { maize: 5 }, out: { meal: 7 }, time: 9, keep: 25 }], desc: 'Grinds grain so it feeds more people.' },
  watermill: { name: 'Watermill', em: '🎡', cat: 'craft', age: 3, w: 3, d: 3, water: 1, cost: { timber: 26, stone: 34, iron: 4 }, bt: 80, slots: 2, kind: 'craft', recipes: [{ in: { wheat: 6 }, out: { bread: 11 }, time: 7 }, { in: { maize: 7 }, out: { meal: 11 }, time: 7, keep: 25 }], desc: 'The river does the grinding. Must stand beside the water.' },
  weaver: { name: 'Weaving house', em: '🧵', cat: 'craft', age: 3, w: 3, d: 2, cost: { timber: 20, clay: 18 }, bt: 46, slots: 2, kind: 'craft', recipes: [{ in: { wool: 3 }, out: { cloth: 2 }, time: 10 }], desc: 'Spins and weaves wool into cloth.' },
  still: { name: 'Peach-brandy still', em: '🥃', cat: 'craft', age: 3, w: 2, d: 2, cost: { timber: 12, clay: 10, iron: 3 }, bt: 36, slots: 1, kind: 'craft', recipes: [{ in: { fruit: 3 }, out: { brandy: 2 }, time: 11, keep: 15 }], desc: 'Mampoer. For the evenings, and for trade.' },
  wagoner: { name: 'Wagon maker', em: '🛞', cat: 'craft', age: 3, w: 3, d: 3, cost: { timber: 24, stone: 10, iron: 4 }, bt: 50, slots: 2, kind: 'craft', recipes: [{ in: { timber: 8, iron: 1, leather: 1 }, out: { carts: 1 }, time: 24, keep: 20 }], desc: 'Builds wagons. Traders pay very well for them.' },
  brewery: { name: 'Brewery', em: '🍺', cat: 'craft', age: 4, w: 4, d: 3, cost: { timber: 30, stone: 40, iron: 6 }, bt: 90, slots: 2, kind: 'craft', recipes: [{ in: { wheat: 3 }, out: { beer: 5 }, time: 10 }], desc: 'A proper town has its own beer.' },

  post: { name: 'Trading post', em: '⚖️', cat: 'town', age: 2, w: 3, d: 3, cost: { timber: 24, clay: 12, stone: 8 }, bt: 50, desc: 'The smous stays all year, neighbours stay longer, and prices improve.' },
  church: { name: 'Church', em: '⛪', cat: 'town', age: 3, w: 4, d: 5, cost: { timber: 36, stone: 50, clay: 16 }, bt: 120, desc: 'The heart of the village.' },
  school: { name: 'School', em: '🏫', cat: 'town', age: 3, w: 4, d: 3, cost: { timber: 26, clay: 26, stone: 14 }, bt: 70, desc: 'Reading and sums. Learning goes half as fast again.' },
  market: { name: 'Market square', em: '🎪', cat: 'town', age: 4, w: 5, d: 5, walk: 1, cost: { timber: 24, stone: 50 }, bt: 80, desc: 'Stalls, gossip and music on a Saturday.' },
  townhall: { name: 'Town hall', em: '🏛️', cat: 'town', age: 4, w: 5, d: 4, cost: { timber: 50, stone: 90, clay: 30, iron: 8 }, bt: 180, desc: 'The last great building. A town needs one.' },
};

// from/to: planting window in month numbers (0 = September). grow: months.
// What each home can be rebuilt as, on the same spot.
export const NEXT_HOME = { hut: 'clayhouse', clayhouse: 'stonehouse' };
export const CROP = {
  veg: { out: 'veg', from: 11, to: 6, grow: 2.2, yield: 28, plant: 14, frost: 1 },
  maize: { out: 'maize', from: 0, to: 3, grow: 4.6, yield: 110, plant: 34, frost: 1, extra: { fodder: 0.3 } },
  wheat: { out: 'wheat', from: 6, to: 9, grow: 5.2, yield: 96, plant: 34, extra: { fodder: 0.3 } },
  fruit: { out: 'fruit', from: 11, to: 1, grow: 4, yield: 80, plant: 10 },
};

export const BRANCH = [['land', '🌽', 'Land'], ['craft', '🔨', 'Craft'], ['folk', '🕯️', 'Community']];
export const TECH = {
  manure: { br: 'land', age: 0, name: 'Kraal manure', cost: { timber: 8 }, time: 40, desc: 'Fields give 20% more.' },
  plough: { br: 'land', age: 1, req: 'manure', name: 'Ox-drawn plough', cost: { timber: 14, iron: 2 }, time: 60, desc: 'Planting and harvesting go 50% faster.' },
  breaks: { br: 'land', age: 1, name: 'Controlled burning', cost: { timber: 10 }, time: 45, desc: 'Firebreaks are cut twice as fast, sparks no longer jump them, and grass near buildings is slower to catch.' },
  furrow: { br: 'land', age: 2, req: 'plough', name: 'Irrigation furrow', cost: { timber: 20, stone: 20 }, time: 80, desc: 'Drought no longer slows your crops, and they give 15% more.' },
  merino: { br: 'land', age: 2, name: 'Merino rams', cost: { rds: 25 }, time: 70, desc: 'Sheep give 50% more wool.' },
  graft: { br: 'land', age: 3, req: 'furrow', name: 'Grafted orchards', cost: { timber: 20, rds: 15 }, time: 80, desc: 'Orchards give 50% more fruit.' },

  riempie: { br: 'craft', age: 0, name: 'Riempies', cost: { hides: 3 }, time: 35, desc: 'Lash broken tools with rawhide. Tools last twice as long.' },
  yoke: { br: 'craft', age: 0, name: 'Shoulder yokes', cost: { timber: 10 }, time: 45, desc: 'Gatherers and harvesters carry 30% more.' },
  bellows: { br: 'craft', age: 1, req: 'riempie', name: 'Goatskin bellows', cost: { hides: 5, timber: 6 }, time: 55, desc: 'Forge and smithy work 50% faster.' },
  tracks: { br: 'craft', age: 2, req: 'yoke', name: 'Wagon tracks', cost: { stone: 25 }, time: 70, desc: 'Everyone walks 20% faster.' },
  coalfire: { br: 'craft', age: 2, req: 'bellows', name: 'Coal stoves', cost: { iron: 4, clay: 12 }, time: 70, desc: 'Homes burn coal first and need half as much fuel.' },
  masonry: { br: 'craft', age: 3, req: 'tracks', name: 'Masonry', cost: { stone: 40, tools: 4 }, time: 90, desc: 'Unlocks stone houses. Building goes 30% faster.' },

  bible: { br: 'folk', age: 0, name: 'Evening readings', cost: { timber: 6 }, time: 35, desc: 'Families gather round the fire. Raises faith and learning.' },
  remedy: { br: 'folk', age: 1, name: 'Boererate', cost: { veg: 10, hides: 2 }, time: 50, desc: 'Home remedies. Health recovers twice as fast.' },
  treaty: { br: 'folk', age: 1, req: 'bible', name: 'Treaties with neighbours', cost: { meat: 12, hides: 3 }, time: 55, desc: 'Agree on grazing and water. Goodwill grows, and prices improve.' },
  nagmaal: { br: 'folk', age: 2, req: 'bible', name: 'Nagmaal gatherings', cost: { meat: 20, rds: 10 }, time: 70, desc: 'Families travel in every quarter. More leisure and more newcomers.' },
  teacher: { br: 'folk', age: 2, req: 'remedy', name: 'Travelling teacher', cost: { rds: 20 }, time: 70, desc: 'Learning goes 30% faster.' },
  charter: { br: 'folk', age: 4, req: 'nagmaal', name: 'Town charter', cost: { rds: 60, leather: 5 }, time: 120, desc: 'The Volksraad recognises your town.' },
};

// Who you can trade with. buys: what they take from you. sells: what they offer.
export const PARTNERS = {
  smous: { name: 'The smous', em: '🧳', line: 'A travelling trader with a loaded wagon.', buys: ['hides', 'leather', 'wool', 'cloth', 'brandy', 'beer', 'carts', 'meat', 'dairy', 'maize'], sells: ['iron', 'tools', 'cloth', 'timber', 'wheat'] },
  hlubi: { name: 'Hlubi homesteads', em: '🏘️', line: 'Farmers and skilled ironworkers up the valley.', buys: ['meat', 'hides', 'cloth', 'leather', 'dairy', 'timber', 'carts'], sells: ['iron', 'maize', 'reeds', 'veg'] },
  zulu: { name: 'Zulu traders', em: '🐂', line: 'Cattle keepers from across the Buffalo River.', buys: ['cloth', 'tools', 'maize', 'meal', 'bread', 'leather'], sells: ['cow', 'hides', 'meat', 'iron'] },
};
export const LOT = 5;

// Towns you can send a wagon to. months: time on the road, there and back. sell, buy: price against val.
// No town buys anything that a town sells, and buying in town costs at least what anyone at home will pay.
export const WAGON_LOAD = 60;
export const TOWNS = {
  pmb: { name: 'Pietermaritzburg', em: '⛪', age: 1, months: 2, sell: 1.25, buy: 1.15, line: 'Over the Biggarsberg and down through Natal.', buys: ['hides', 'wool', 'leather', 'dairy', 'wheat', 'brandy', 'beer'], sells: ['iron', 'tools', 'cloth', 'coffee'] },
  port: { name: 'Port Natal', em: '⚓', age: 2, months: 3.5, sell: 1.55, buy: 1.1, line: 'All the way to the sea, where ships pay best.', buys: ['hides', 'wool', 'leather', 'dairy', 'wheat', 'brandy', 'beer'], sells: ['iron', 'tools', 'cloth', 'coffee'] },
};

export const NAMES_M = ['Piet', 'Jan', 'Hendrik', 'Gert', 'Koos', 'Willem', 'Andries', 'Danie', 'Frans', 'Karel', 'Sarel', 'Louw', 'Barend', 'Dirk', 'Faan', 'Hannes'];
export const NAMES_F = ['Anna', 'Maria', 'Johanna', 'Susanna', 'Hester', 'Elsie', 'Magdalena', 'Aletta', 'Katrien', 'Sannie', 'Martha', 'Petronella', 'Lena', 'Cornelia', 'Rachel', 'Sara'];
