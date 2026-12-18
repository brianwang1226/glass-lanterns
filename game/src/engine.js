// Glass Lanterns rules engine: pure state, no DOM, so the same code
// runs in the browser, in the headless tests and in the AI lookahead.
//
// The duel: both hands lie face up on the glass table. Each round has
// three lantern lanes, each with a wind suit. Players take turns laying
// one card into a lane (at most two of your cards per lane, three plays
// per round, the rest of your hand carries over). When both have played
// three, the lanes resolve left to right: the higher power takes the
// lantern and the loser takes damage equal to the margin (capped).
// Reduce the Keeper to 0 life, or hold more lanterns after round 8.
import { buildDeck, isFlare, lanePower, SUITS } from './cards.js';
import { mulberry32, pick, shuffle } from './random.js';

export const PLAYER = 0;
export const KEEPER = 1;
export const START_LIFE = 38;
export const HAND_SIZE = 5;
export const PLAYS_PER_ROUND = 3;
export const LANES = 3;
export const MAX_PER_LANE = 2;
export const DAMAGE_CAP = 6;
export const FINAL_ROUND = 8;

function makeSide(rng, owner) {
  return {
    life: START_LIFE,
    lanterns: 0,
    deck: shuffle(rng, buildDeck(owner)),
    hand: [],
    discard: [],
  };
}

export function createGame(seed, difficulty = 'keeper') {
  const rng = mulberry32(seed);
  const state = {
    seed,
    difficulty,
    rng,
    round: 0,
    leader: PLAYER,
    turn: PLAYER,
    phase: 'play', // play | resolve | over
    sides: [makeSide(rng, 'you'), makeSide(rng, 'keeper')],
    lanes: [],
    playsMade: [0, 0],
    resolvedLanes: 0,
    winner: null,
    winReason: '',
    log: [],
    stats: { biggestMargin: 0, lanesWon: [0, 0], damageDealt: [0, 0] },
  };
  startRound(state);
  return state;
}

function drawUpTo(state, side) {
  const s = state.sides[side];
  while (s.hand.length < HAND_SIZE) {
    if (s.deck.length === 0) {
      if (s.discard.length === 0) break;
      s.deck = shuffle(state.rng, s.discard);
      s.discard = [];
    }
    s.hand.push(s.deck.pop());
  }
}

// One tiebreak policy everywhere a duel can end with both sides at or
// below 0 life (double KO, sudden-death burn, the round-12 backstop):
// higher remaining life, then more lanterns, then the player — the
// challenger keeps the light on a dead heat. Lanes in a round resolve
// as one exchange, so a double KO is settled by this, not lane order.
function duelWinner(state) {
  const [you, keeper] = state.sides;
  if (you.life !== keeper.life) return you.life > keeper.life ? PLAYER : KEEPER;
  if (you.lanterns !== keeper.lanterns) return you.lanterns > keeper.lanterns ? PLAYER : KEEPER;
  return PLAYER;
}

export function startRound(state) {
  state.round += 1;
  state.leader = state.round % 2 === 1 ? PLAYER : KEEPER;
  state.turn = state.leader;
  state.playsMade = [0, 0];
  state.resolvedLanes = 0;
  state.phase = 'play';
  // Three winds, never all the same suit.
  let winds = [0, 1, 2].map(() => pick(state.rng, SUITS).id);
  if (winds[0] === winds[1] && winds[1] === winds[2]) {
    winds[2] = SUITS[(SUITS.findIndex((s) => s.id === winds[2]) + 1) % SUITS.length].id;
  }
  state.lanes = winds.map((wind) => ({ wind, cards: [[], []] }));
  drawUpTo(state, PLAYER);
  drawUpTo(state, KEEPER);
  if (state.round > FINAL_ROUND) {
    // Sudden death: the glass table burns both duelists each round.
    state.sides[PLAYER].life -= 2;
    state.sides[KEEPER].life -= 2;
    state.log.push('Sudden death: the table burns both duelists for 2.');
    if (state.sides[PLAYER].life <= 0 || state.sides[KEEPER].life <= 0) {
      state.winner = duelWinner(state);
      state.winReason = state.winner === PLAYER
        ? 'Sudden death burned the Keeper\'s last lantern out.'
        : 'Sudden death burned your last lantern out.';
      state.phase = 'over';
    }
  }
  return state;
}

export function legalMoves(state, side) {
  if (state.phase !== 'play' || state.playsMade[side] >= PLAYS_PER_ROUND) return [];
  const moves = [];
  state.sides[side].hand.forEach((card, handIndex) => {
    state.lanes.forEach((lane, laneIndex) => {
      if (lane.cards[side].length < MAX_PER_LANE) moves.push({ handIndex, laneIndex, card });
    });
  });
  return moves;
}

export function playCard(state, side, handIndex, laneIndex) {
  const move = legalMoves(state, side)
    .find((m) => m.handIndex === handIndex && m.laneIndex === laneIndex);
  if (!move) return null;
  const [card] = state.sides[side].hand.splice(handIndex, 1);
  state.lanes[laneIndex].cards[side].push(card);
  state.playsMade[side] += 1;
  const other = 1 - side;
  if (state.playsMade[PLAYER] >= PLAYS_PER_ROUND
      && state.playsMade[KEEPER] >= PLAYS_PER_ROUND) {
    state.phase = 'resolve';
  } else if (state.playsMade[other] < PLAYS_PER_ROUND) {
    state.turn = other;
  } else {
    state.turn = side;
  }
  // Defensive: a side with no legal move (empty hand, every lane full)
  // passes the rest of the round instead of soft-locking the duel.
  while (state.phase === 'play'
      && state.playsMade[state.turn] < PLAYS_PER_ROUND
      && legalMoves(state, state.turn).length === 0) {
    state.playsMade[state.turn] = PLAYS_PER_ROUND;
    if (state.playsMade[PLAYER] >= PLAYS_PER_ROUND
        && state.playsMade[KEEPER] >= PLAYS_PER_ROUND) {
      state.phase = 'resolve';
    } else {
      state.turn = 1 - state.turn;
    }
  }
  return card;
}

// What a lane would score right now, per side.
export function laneScores(state, laneIndex) {
  const lane = state.lanes[laneIndex];
  return [
    lanePower(lane.cards[PLAYER], lane.wind),
    lanePower(lane.cards[KEEPER], lane.wind),
  ];
}

// Resolve one lane: award the lantern, deal the damage, report what
// happened so the table can animate it. Returns null when all are done.
export function resolveNextLane(state) {
  if (state.phase !== 'resolve' || state.resolvedLanes >= LANES) return null;
  const laneIndex = state.resolvedLanes;
  const lane = state.lanes[laneIndex];
  const [you, keeper] = laneScores(state, laneIndex);
  const result = { laneIndex, you, keeper, winner: null, damage: 0, flare: false };
  if (you !== keeper) {
    const winner = you > keeper ? PLAYER : KEEPER;
    const loser = 1 - winner;
    result.winner = winner;
    result.flare = lane.cards[winner].some(isFlare);
    result.damage = Math.min(Math.abs(you - keeper), DAMAGE_CAP) + (result.flare ? 1 : 0);
    state.sides[winner].lanterns += 1;
    state.sides[loser].life -= result.damage;
    state.stats.lanesWon[winner] += 1;
    state.stats.damageDealt[winner] += result.damage;
    state.stats.biggestMargin = Math.max(state.stats.biggestMargin, Math.abs(you - keeper));
  }
  state.resolvedLanes += 1;
  return result;
}

// After the last lane: clear the table, decide the duel or deal again.
export function finishRound(state) {
  for (const lane of state.lanes) {
    state.sides[PLAYER].discard.push(...lane.cards[PLAYER]);
    state.sides[KEEPER].discard.push(...lane.cards[KEEPER]);
  }
  const [you, keeper] = state.sides;
  if (you.life <= 0 || keeper.life <= 0) {
    state.winner = duelWinner(state);
    state.winReason = state.winner === PLAYER
      ? 'The Keeper\'s last lantern went dark.'
      : 'Your last lantern went dark.';
    state.phase = 'over';
    return state;
  }
  if (state.round >= FINAL_ROUND && you.lanterns !== keeper.lanterns) {
    state.winner = you.lanterns > keeper.lanterns ? PLAYER : KEEPER;
    state.winReason = state.winner === PLAYER
      ? `You hold ${you.lanterns} lanterns to the Keeper's ${keeper.lanterns}.`
      : `The Keeper holds ${keeper.lanterns} lanterns to your ${you.lanterns}.`;
    state.phase = 'over';
    return state;
  }
  if (state.round >= FINAL_ROUND + 4) {
    // Absolute backstop so a duel can never run forever.
    state.winner = duelWinner(state);
    state.winReason = 'The glass table cooled, and the brighter side kept the light.';
    state.phase = 'over';
    return state;
  }
  startRound(state);
  return state;
}

// Convenience for tests and the AI: play a whole round out at once.
export function resolveWholeRound(state) {
  const results = [];
  let result = resolveNextLane(state);
  while (result) {
    results.push(result);
    result = resolveNextLane(state);
  }
  finishRound(state);
  return results;
}
