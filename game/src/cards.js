// cards.js — the four suits of Embercourt, the deck, and court abilities.
// A card is { id, suit, rank }: rank 1..9 is its power, and the rank-9
// "court" card of each suit carries an ability that fires when played.

export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', color: '#ff7a3c', deep: '#8a2c0d', beats: 'grove' },
  grove: { name: 'Grove', glyph: '❧', color: '#7ed957', deep: '#1e5c26', beats: 'gale' },
  gale:  { name: 'Gale',  glyph: '≋', color: '#c9a7ff', deep: '#4b2a86', beats: 'tide' },
  tide:  { name: 'Tide',  glyph: '◠', color: '#4cc3ff', deep: '#0d4a7a', beats: 'ember' },
};
export const SUIT_KEYS = Object.keys(SUITS);

// The three lanes each favour one suit: a matching card there gains +1 power.
export const LANES = [
  { suit: 'ember', name: 'Ember Gate' },
  { suit: 'tide',  name: 'Tide Gate' },
  { suit: 'grove', name: 'Grove Gate' },
];

export const COURT_TEXT = {
  ember: 'Court of Embers — deal 2 damage to the rival Heart.',
  tide:  'Court of Tides — draw 2 cards.',
  grove: 'Court of the Grove — mend your Heart by 3.',
  gale:  'Court of Gales — shatter the weakest rival card in this lane.',
};

let nextId = 1;
export function makeDeck(rng) {
  const deck = [];
  for (const suit of SUIT_KEYS)
    for (let rank = 1; rank <= 9; rank++)
      deck.push({ id: nextId++, suit, rank });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const isCourt = (card) => card.rank === 9;
export const suitBeats = (a, b) => SUITS[a].beats === b;

// Deterministic PRNG so screenshot seeds and tests reproduce a match.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
