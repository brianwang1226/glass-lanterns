// The deck: four lantern suits, values 1-9. A 1 is a Spark (wild suit),
// a 9 is a Flare (winning its lane burns for 1 extra damage).
export const SUITS = [
  { id: 'ember', name: 'Ember', color: '#e4572e', deep: '#8f2d12', glow: '#ffb347' },
  { id: 'tide', name: 'Tide', color: '#2e86e4', deep: '#144a86', glow: '#8fd0ff' },
  { id: 'leaf', name: 'Leaf', color: '#3fae5a', deep: '#1d5c31', glow: '#a7e8b0' },
  { id: 'star', name: 'Star', color: '#8b5cf6', deep: '#4c2a99', glow: '#d3b8ff' },
];

export const suitById = (id) => SUITS.find((s) => s.id === id);

export function cardName(card) {
  const suit = suitById(card.suit).name;
  if (card.value === 1) return `${suit} Spark`;
  if (card.value === 9) return `${suit} Flare`;
  return `${suit} ${card.value}`;
}

export function buildDeck(owner) {
  const deck = [];
  for (const suit of SUITS) {
    for (let value = 1; value <= 9; value += 1) {
      deck.push({ id: `${owner}-${suit.id}-${value}`, suit: suit.id, value });
    }
  }
  return deck;
}

export const isSpark = (card) => card.value === 1;
export const isFlare = (card) => card.value === 9;

// Power of one side's cards in a lane, with the bonuses broken out so the
// table can show exactly where every point came from.
export function laneBreakdown(cards, windSuit) {
  let base = 0;
  let wind = 0;
  for (const card of cards) {
    base += card.value;
    if (card.suit === windSuit || isSpark(card)) wind += 2;
  }
  let pair = 0;
  let twins = 0;
  if (cards.length === 2) {
    const [a, b] = cards;
    if (a.suit === b.suit || isSpark(a) || isSpark(b)) pair = 2;
    if (a.value === b.value) twins = 3;
  }
  return { base, wind, pair, twins, total: base + wind + pair + twins };
}

export const lanePower = (cards, windSuit) => laneBreakdown(cards, windSuit).total;
