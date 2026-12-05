export const CATEGORIES = {
  Food: ['Pizza','Sushi','Biryani','Pancakes','Tacos','Ice cream','Curry','Burger','Pasta','Chocolate','Popcorn','Salad','Braai','Bunny chow','Sandwich','Dumplings'],
  Animals: ['Elephant','Penguin','Giraffe','Dolphin','Lion','Octopus','Kangaroo','Owl','Crocodile','Hedgehog','Zebra','Flamingo','Bat','Rhino','Monkey','Shark'],
  Places: ['Beach','Airport','Hospital','Library','Cinema','Supermarket','Stadium','Museum','Desert','Zoo','Casino','School','Farm','Mountain','Train station','Prison'],
  Jobs: ['Doctor','Pilot','Teacher','Chef','Farmer','Firefighter','Dentist','Barber','Plumber','Astronaut','Lawyer','Magician','Detective','Taxi driver','Developer','Judge'],
  Objects: ['Umbrella','Toothbrush','Mirror','Backpack','Candle','Scissors','Headphones','Ladder','Passport','Clock','Wallet','Guitar','Telescope','Hammer','Blanket','Kettle'],
  Activities: ['Swimming','Camping','Karaoke','Skateboarding','Fishing','Chess','Yoga','Dancing','Hiking','Bowling','Painting','Surfing','Cooking','Gardening','Road trip','Sleepover']
};
export const RANDOM_MIX = 'Random mix';
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;

export const shuffle = (a, rnd = Math.random) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
export const pick = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];

// Impostors never reach half the table, so the crew can always outvote them.
export const maxImpostors = n => Math.max(1, Math.floor((n - 1) / 2));

export function newGame({ names, imps, cat, hint }, rnd = Math.random) {
  const catName = cat === RANDOM_MIX ? pick(Object.keys(CATEGORIES), rnd) : cat;
  return {
    hint,
    catName,
    word: pick(CATEGORIES[catName], rnd),
    order: shuffle(names, rnd),
    impostors: shuffle(names, rnd).slice(0, Math.min(imps, maxImpostors(names.length))),
    first: pick(names, rnd)
  };
}
