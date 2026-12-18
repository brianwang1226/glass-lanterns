// Keeper Sable's brain. Both hands are face up, so she reads yours:
// she values winning a lane, flipping a lane you lead, matching the
// wind, pairing suits, and not wasting a Flare on a lane already won.
// Difficulty is how much noise blurs her judgement (and, on Master,
// whether she prices in your best reply).
import { isFlare, isSpark, lanePower } from './cards.js';
import { KEEPER, legalMoves, MAX_PER_LANE, PLAYER, PLAYS_PER_ROUND } from './engine.js';

const NOISE = { apprentice: 7, keeper: 3, master: 0.7 };

function laneMarginAfter(state, side, laneIndex, card) {
  const lane = state.lanes[laneIndex];
  const mine = lanePower([...lane.cards[side], card], lane.wind);
  const theirs = lanePower(lane.cards[1 - side], lane.wind);
  return mine - theirs;
}

// The strongest answer the other side could still lay into this lane.
function bestReplySwing(state, side, laneIndex) {
  const other = 1 - side;
  if (state.playsMade[other] >= PLAYS_PER_ROUND) return 0;
  const lane = state.lanes[laneIndex];
  if (lane.cards[other].length >= MAX_PER_LANE) return 0;
  const before = lanePower(lane.cards[other], lane.wind);
  let best = 0;
  for (const card of state.sides[other].hand) {
    best = Math.max(best, lanePower([...lane.cards[other], card], lane.wind) - before);
  }
  return best;
}

export function scoreMove(state, side, move) {
  const lane = state.lanes[move.laneIndex];
  const marginBefore = lanePower(lane.cards[side], lane.wind)
    - lanePower(lane.cards[1 - side], lane.wind);
  const margin = laneMarginAfter(state, side, move.laneIndex, move.card);
  const laneDecided = lane.cards[side].length + 1 >= MAX_PER_LANE
    && lane.cards[1 - side].length >= MAX_PER_LANE;
  const playsLeftAfter = PLAYS_PER_ROUND - state.playsMade[side] - 1;

  let score = 0;
  if (margin > 0) {
    // Winning: a decided lane is worth the lantern plus the burn.
    score += laneDecided ? 11 + Math.min(margin, 6) * 1.3 : 4.5 + Math.min(margin, 4) * 0.4;
    if (marginBefore <= 0) score += 3.5; // flipping a lane they led
    if (margin > 5) score -= (margin - 5) * 1.1; // overkill wastes power
  } else if (margin === 0) {
    score += 1.2; // a tie denies them the lantern
  } else {
    score += margin * 0.55; // losing by less still softens the burn
    if (laneDecided) score -= 6;
  }
  // Economy: big cards are worth saving while there are plays to spare.
  score -= move.card.value * (playsLeftAfter > 0 ? 0.5 : 0.12);
  if (playsLeftAfter > 0) score -= Math.max(0, move.card.value - 7) * 0.8;
  if (isFlare(move.card) && margin > 0) score += 1.6; // flare burn
  if (isSpark(move.card) && lane.cards[side].length === 1) score += 1.4; // wild pair
  if (move.card.suit === lane.wind) score += 0.8; // ride the wind
  // Opening a fresh lane with a mid card keeps options open.
  if (lane.cards[side].length === 0 && lane.cards[1 - side].length === 0) score += 0.6;
  return score;
}

export function chooseAiMove(state, difficulty = state.difficulty) {
  const moves = legalMoves(state, KEEPER);
  if (moves.length === 0) return null;
  const noise = NOISE[difficulty] ?? NOISE.keeper;
  let best = null;
  for (const move of moves) {
    let score = scoreMove(state, KEEPER, move) + state.rng() * noise;
    if (difficulty === 'master') {
      // Price in your best answer to this lane before committing.
      score -= bestReplySwing(state, KEEPER, move.laneIndex) * 0.45;
    }
    if (!best || score > best.score) best = { ...move, score };
  }
  return best;
}

// A one-line read of the table, shown under the lanes so the player can
// see what the Keeper is threatening.
export function keeperThreat(state) {
  if (state.phase !== 'play') return '';
  const move = chooseAiMovePreview(state);
  if (!move) return '';
  const names = ['left', 'centre', 'right'];
  return `Sable eyes the ${names[move.laneIndex]} lantern…`;
}

// Same scoring, no randomness consumed: a preview must not change fate.
function chooseAiMovePreview(state) {
  const moves = legalMoves(state, KEEPER);
  let best = null;
  for (const move of moves) {
    const score = scoreMove(state, KEEPER, move);
    if (!best || score > best.score) best = { ...move, score };
  }
  return best;
}

export { PLAYER };
