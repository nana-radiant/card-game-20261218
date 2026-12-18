// cards.js — the card pool, shapes, counter cycle, rival decks, deck building.
// A card is a folded paper creature. Its shape decides folding (same shape
// stacked multiplies power) and countering (counter-shape unfolds a stack).

export const SHAPES = {
  crane: { label: 'Crane', color: '#c73e2c', soft: '#f3d9d2' },
  frog:  { label: 'Frog',  color: '#5d7a52', soft: '#dde5d4' },
  boat:  { label: 'Boat',  color: '#2e4a7a', soft: '#d6deeb' },
  kite:  { label: 'Kite',  color: '#b8862b', soft: '#f0e3c4' },
  star:  { label: 'Star',  color: '#1d2a44', soft: '#e6dfc9' },
};

// crane > frog > boat > kite > crane. Star is wild: it folds onto anything
// and counters anything.
export const COUNTERS = { crane: 'frog', frog: 'boat', boat: 'kite', kite: 'crane' };

export function shapesFold(a, b) {
  return a === b || a === 'star' || b === 'star';
}
export function shapeCounters(attacker, defender) {
  return attacker === 'star' || COUNTERS[attacker] === defender;
}

// effect kinds: none draw paper mend thunder ink shield gust copy crease
const C = (id, name, shape, cost, power, rarity, kind, amount, text) =>
  ({ id, name, shape, cost, power, rarity, effect: { kind, amount }, text });

export const CARD_POOL = [
  C('dawn-crane', 'Dawn Crane', 'crane', 1, 2, 'common', 'none', 0, 'A first crease at daybreak.'),
  C('paper-crane', 'Paper Crane', 'crane', 2, 3, 'common', 'draw', 1, 'Draw a card.'),
  C('crease-apprentice', 'Crease Apprentice', 'crane', 2, 2, 'common', 'paper', 1, 'Gain 1 Paper.'),
  C('vermilion-crane', 'Vermilion Crane', 'crane', 3, 5, 'rare', 'thunder', 2, 'Thunder: deal 2 to the rival.'),
  C('storm-crane', 'Storm Crane', 'crane', 4, 6, 'rare', 'ink', 1, 'Ink: the rival discards a card.'),
  C('thousandth-crane', 'Thousandth Crane', 'crane', 5, 8, 'epic', 'mend', 6, 'Mend 6 life. The wish is granted.'),
  C('crane-mother', 'Crane Mother', 'crane', 6, 9, 'epic', 'draw', 2, 'Draw 2 cards.'),
  C('pond-frog', 'Pond Frog', 'frog', 1, 2, 'common', 'mend', 1, 'Mend 1 life.'),
  C('puddle-frog', 'Puddle Frog', 'frog', 1, 1, 'common', 'draw', 1, 'Draw a card.'),
  C('rain-frog', 'Rain Frog', 'frog', 2, 3, 'common', 'paper', 1, 'Gain 1 Paper.'),
  C('jade-frog', 'Jade Frog', 'frog', 3, 4, 'rare', 'shield', 3, 'Shield this lane for 3.'),
  C('moon-frog', 'Moon Frog', 'frog', 3, 5, 'rare', 'draw', 1, 'Draw a card.'),
  C('thunder-frog', 'Thunder Frog', 'frog', 4, 6, 'rare', 'thunder', 3, 'Thunder: deal 3 to the rival.'),
  C('bullfrog-king', 'Bullfrog King', 'frog', 6, 10, 'epic', 'shield', 5, 'Shield this lane for 5.'),
  C('paper-boat', 'Paper Boat', 'boat', 1, 2, 'common', 'gust', 0, 'Gust: this stack slides to a calmer lane.'),
  C('drift-boat', 'Drift Boat', 'boat', 2, 3, 'common', 'mend', 2, 'Mend 2 life.'),
  C('river-boat', 'River Boat', 'boat', 2, 4, 'common', 'none', 0, 'It knows every bend of the river.'),
  C('ink-boat', 'Ink Boat', 'boat', 3, 4, 'rare', 'ink', 1, 'Ink: the rival discards a card.'),
  C('lantern-boat', 'Lantern Boat', 'boat', 3, 5, 'rare', 'mend', 3, 'Mend 3 life.'),
  C('storm-boat', 'Storm Boat', 'boat', 5, 8, 'epic', 'gust', 0, 'Gust: this stack slides to a calmer lane.'),
  C('admirals-boat', "Admiral's Boat", 'boat', 6, 9, 'epic', 'copy', 0, 'Copy the rival top card here into your hand.'),
  C('sparrow-kite', 'Sparrow Kite', 'kite', 1, 3, 'common', 'none', 0, 'Small, quick, unbothered by weather.'),
  C('tailwind-kite', 'Tailwind Kite', 'kite', 2, 4, 'common', 'none', 0, 'The wind does half the work.'),
  C('crosswind-kite', 'Crosswind Kite', 'kite', 2, 3, 'common', 'gust', 0, 'Gust: this stack slides to a calmer lane.'),
  C('gold-kite', 'Gold-Foil Kite', 'kite', 3, 5, 'rare', 'paper', 2, 'Gain 2 Paper.'),
  C('hawk-kite', 'Hawk Kite', 'kite', 4, 7, 'rare', 'none', 0, 'Sparrows hold their breath.'),
  C('lightning-kite', 'Lightning Kite', 'kite', 4, 5, 'rare', 'thunder', 4, 'Thunder: deal 4 to the rival.'),
  C('dragon-kite', 'Dragon Kite', 'kite', 6, 11, 'epic', 'thunder', 2, 'Thunder: deal 2 to the rival.'),
  C('little-star', 'Little Star', 'star', 1, 1, 'common', 'paper', 1, 'Wild. Gain 1 Paper.'),
  C('wishing-star', 'Wishing Star', 'star', 2, 3, 'rare', 'draw', 1, 'Wild. Draw a card.'),
  C('crease-star', 'Crease Star', 'star', 3, 4, 'rare', 'crease', 3, 'Wild. This stack gains +3 power.'),
  C('north-star', 'North Star', 'star', 4, 6, 'epic', 'shield', 4, 'Wild. Shield this lane for 4.'),
  C('falling-star', 'Falling Star', 'star', 5, 7, 'epic', 'thunder', 5, 'Wild. Thunder: deal 5 to the rival.'),
  C('origami-sun', 'Origami Sun', 'star', 6, 10, 'epic', 'paper', 3, 'Wild. Gain 3 Paper.'),
];

const BY_ID = new Map(CARD_POOL.map((c) => [c.id, c]));
export function cardById(id) { return BY_ID.get(id); }

export const STARTER_DECK = [
  'dawn-crane', 'dawn-crane', 'paper-crane', 'paper-crane', 'crease-apprentice',
  'pond-frog', 'pond-frog', 'rain-frog', 'puddle-frog', 'moon-frog',
  'paper-boat', 'drift-boat', 'river-boat', 'river-boat', 'lantern-boat',
  'sparrow-kite', 'sparrow-kite', 'tailwind-kite', 'gold-kite', 'little-star',
];

export const RIVALS = [
  {
    id: 'kite-runner', name: 'The Kite Runner', title: 'First of the Storm Court',
    life: 30, quality: 0.35, portrait: 'runner', color: '#b8862b',
    quote: 'Catch me if your creases can.',
    deck: [
      'sparrow-kite', 'sparrow-kite', 'tailwind-kite', 'tailwind-kite', 'crosswind-kite',
      'crosswind-kite', 'gold-kite', 'hawk-kite', 'dawn-crane', 'paper-crane',
      'pond-frog', 'rain-frog', 'river-boat', 'drift-boat', 'little-star',
      'sparrow-kite', 'tailwind-kite', 'gold-kite', 'paper-boat', 'puddle-frog',
    ],
  },
  {
    id: 'ink-widow', name: 'The Ink Widow', title: 'Second of the Storm Court',
    life: 38, quality: 0.65, portrait: 'widow', color: '#2e4a7a',
    quote: 'Every letter you fold, I have already read.',
    deck: [
      'ink-boat', 'ink-boat', 'lantern-boat', 'river-boat', 'river-boat',
      'drift-boat', 'paper-boat', 'storm-boat', 'moon-frog', 'jade-frog',
      'rain-frog', 'pond-frog', 'storm-crane', 'paper-crane', 'vermilion-crane',
      'wishing-star', 'crease-star', 'tailwind-kite', 'gold-kite', 'admirals-boat',
    ],
  },
  {
    id: 'storm-keeper', name: 'The Storm Keeper', title: 'Master of the Paper Sky',
    life: 46, quality: 0.95, portrait: 'keeper', color: '#c73e2c',
    quote: 'Fold a thousand cranes. I will unfold them all.',
    deck: [
      'vermilion-crane', 'storm-crane', 'thousandth-crane', 'crane-mother', 'paper-crane',
      'thunder-frog', 'bullfrog-king', 'moon-frog', 'jade-frog', 'storm-boat',
      'admirals-boat', 'ink-boat', 'lightning-kite', 'dragon-kite', 'hawk-kite',
      'falling-star', 'north-star', 'origami-sun', 'crease-star', 'wishing-star',
    ],
  },
];

let uidCounter = 1;
export function makeInstance(id) { return { uid: uidCounter++, id }; }
export function buildDeck(ids, rng) {
  const deck = ids.map(makeInstance);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
