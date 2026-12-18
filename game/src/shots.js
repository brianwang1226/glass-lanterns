// Deterministic screenshot scenes (?shot=title|table|win|loss&seed=N):
// real game states staged through the engine, rendered by the same code
// a player sees. Used to take the entry's screenshots.
import { createGame, KEEPER, PLAYER } from './engine.js';

const card = (owner, suit, value) => ({ id: `${owner}-${suit}-${value}`, suit, value });

function stageTable(seed) {
  const state = createGame(seed, 'keeper');
  state.round = 3;
  state.turn = PLAYER;
  state.leader = PLAYER;
  state.playsMade = [2, 2];
  state.sides[PLAYER].life = 26;
  state.sides[KEEPER].life = 23;
  state.sides[PLAYER].lanterns = 3;
  state.sides[KEEPER].lanterns = 2;
  state.sides[PLAYER].deck = state.sides[PLAYER].deck.slice(0, 21);
  state.sides[KEEPER].deck = state.sides[KEEPER].deck.slice(0, 21);
  state.sides[PLAYER].hand = [
    card('you', 'star', 8), card('you', 'tide', 1), card('you', 'leaf', 6),
  ];
  state.sides[KEEPER].hand = [
    card('keeper', 'ember', 9), card('keeper', 'leaf', 4), card('keeper', 'tide', 7),
  ];
  state.lanes = [
    { wind: 'ember', cards: [[card('you', 'ember', 7), card('you', 'ember', 4)], [card('keeper', 'tide', 8)]] },
    { wind: 'star', cards: [[card('you', 'star', 5)], [card('keeper', 'star', 6), card('keeper', 'leaf', 6)]] },
    { wind: 'leaf', cards: [[], []] },
  ];
  return state;
}

function stageOver(seed, won) {
  const state = stageTable(seed);
  state.phase = 'over';
  state.winner = won ? PLAYER : KEEPER;
  state.round = won ? 6 : 7;
  state.sides[PLAYER].life = won ? 14 : 0;
  state.sides[KEEPER].life = won ? 0 : 17;
  state.sides[PLAYER].lanterns = won ? 7 : 4;
  state.sides[KEEPER].lanterns = won ? 4 : 8;
  state.winReason = won
    ? 'The Keeper\'s last lantern went dark.'
    : 'Your last lantern went dark.';
  state.stats = {
    biggestMargin: 9,
    lanesWon: won ? [7, 4] : [4, 8],
    damageDealt: won ? [26, 15] : [14, 27],
  };
  return state;
}

export function stageShot(view, shot, seed) {
  view.time = 1.7; // frozen, so every render of a scene is identical
  view.frozen = true;
  if (shot === 'title') {
    view.screen = 'title';
    view.difficulty = 'keeper';
  } else if (shot === 'win' || shot === 'loss') {
    view.screen = 'over';
    view.state = stageOver(seed, shot === 'win');
    view.message = '';
    view.hint = '';
  } else {
    view.screen = 'table';
    view.state = stageTable(seed);
    view.selected = 0;
    view.focusLane = 2;
    view.message = 'Round 3 — your play. Sable holds a Flare…';
    view.hint = 'Star 8 selected: the right lane glows Leaf wind. Pair, wind and twins all count.';
  }
}
