// Glass Lanterns — main state machine: title, the duel, the result.
// Rules live in engine.js, Sable's brain in ai.js, drawing in render.js.
import { chooseAiMove, keeperThreat } from './ai.js';
import { isMuted, setMuted, sounds } from './audio.js';
import { cardName } from './cards.js';
import {
  createGame, finishRound, KEEPER, laneScores, PLAYER, playCard, resolveNextLane,
} from './engine.js';
import { attachInput } from './input.js';
import {
  drawScene, inRect, laneRect, laneSlotRect, opponentCardRect,
  overButtons, playerCardRect, titleButtons, LANE_CENTERS,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || (Date.now() % 1000000000);

const view = {
  screen: 'title',
  state: null,
  difficulty: 'keeper',
  selected: -1,
  focusLane: 1,
  hoverCard: -1,
  hoverKeeper: -1,
  hoverLane: -1,
  hoverButton: null,
  message: '',
  hint: '',
  time: 0,
  frozen: false,
  flying: null,
  floaters: [],
  particles: [],
  banner: null,
  resolvingLane: -1,
  muted: false,
};

let busy = false;
let gameToken = 0;
let seedCounter = 0;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function burst(x, y, color, count = 22) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 60 + Math.random() * 150;
    view.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
      r: 2 + Math.random() * 3, t: 0, dur: 0.8 + Math.random() * 0.5, color,
    });
  }
}

function floater(str, x, y, color, size = 30) {
  view.floaters.push({ str, x, y, color, size, t: 0, dur: 1.5 });
}

function showBanner(title, sub) {
  view.banner = { title, sub, t: 0 };
}

function refreshHint() {
  const { state } = view;
  if (!state || state.phase !== 'play') return;
  if (state.turn === PLAYER) {
    view.message = view.selected >= 0
      ? `${cardName(state.sides[PLAYER].hand[view.selected])} — choose a lane`
      : 'Your play — pick a card';
    view.hint = keeperThreat(state)
      + '  ·  click a card, then a lane (or keys 1-5, ← →, Enter)';
  } else {
    view.message = 'Sable studies your hand…';
    view.hint = 'Both hands are face up. She is counting wind, pairs and twins.';
  }
}

function startGame() {
  gameToken += 1;
  seedCounter += 1;
  view.state = createGame(baseSeed + seedCounter * 7919, view.difficulty);
  view.screen = 'table';
  view.selected = -1;
  view.focusLane = 1;
  view.floaters = [];
  view.particles = [];
  view.flying = null;
  busy = false;
  sounds.deal();
  showBanner('Round 1', 'You lead. Three lanterns are lit — take them.');
  refreshHint();
}

async function animatePlay(card, fromRect, laneIndex, side) {
  const slot = view.state.lanes[laneIndex].cards[side].length - 1;
  view.flying = {
    card, from: fromRect, to: laneSlotRect(laneIndex, side, slot),
    t: 0, spin: side === PLAYER ? 0.12 : -0.12,
  };
  await sleep(380);
  view.flying = null;
  if (side === PLAYER) sounds.place(); else sounds.keeperPlace();
  burst(LANE_CENTERS[laneIndex], side === PLAYER ? 412 : 280, '#ffd166', 10);
}

async function afterPlay(token) {
  const { state } = view;
  if (state.phase === 'resolve') {
    await resolveSequence(token);
    return;
  }
  refreshHint();
  if (state.turn === KEEPER) {
    busy = true;
    await sleep(720);
    if (token !== gameToken) return;
    await keeperPlay(token);
  } else {
    busy = false;
  }
}

async function keeperPlay(token) {
  const { state } = view;
  const move = chooseAiMove(state, view.difficulty);
  if (!move) { busy = false; return; }
  const fromRect = opponentCardRect(move.handIndex, state.sides[KEEPER].hand.length);
  const card = playCard(state, KEEPER, move.handIndex, move.laneIndex);
  view.message = `Sable lays ${cardName(card)} ${['left', 'centre', 'right'][move.laneIndex]}.`;
  await animatePlay(card, fromRect, move.laneIndex, KEEPER);
  if (token !== gameToken) return;
  await afterPlay(token);
}

async function playerPlay(laneIndex) {
  const { state } = view;
  if (busy || !state || state.phase !== 'play' || state.turn !== PLAYER) return;
  if (view.selected < 0) { view.focusLane = laneIndex; return; }
  if (state.lanes[laneIndex].cards[PLAYER].length >= 2) {
    view.message = 'That lane already holds two of your cards.';
    sounds.click();
    return;
  }
  busy = true;
  const token = gameToken;
  const handIndex = view.selected;
  const fromRect = playerCardRect(handIndex, state.sides[PLAYER].hand.length);
  const card = playCard(state, PLAYER, handIndex, laneIndex);
  view.selected = -1;
  view.focusLane = laneIndex;
  if (!card) { busy = false; return; }
  await animatePlay(card, fromRect, laneIndex, PLAYER);
  if (token !== gameToken) return;
  await afterPlay(token);
}

async function resolveSequence(token) {
  const { state } = view;
  busy = true;
  view.selected = -1;
  view.message = 'The lanterns decide…';
  view.hint = '';
  await sleep(650);
  for (let i = 0; i < 3; i += 1) {
    if (token !== gameToken) return;
    view.resolvingLane = i;
    const [you, keeper] = laneScores(state, i);
    view.message = `${['Left', 'Centre', 'Right'][i]} lantern: ${keeper} — ${you}`;
    await sleep(620);
    const result = resolveNextLane(state);
    const cx = LANE_CENTERS[i];
    if (result.winner === PLAYER) {
      sounds.laneWin();
      if (result.flare) sounds.burn();
      floater(`+ lantern · Sable −${result.damage} ♥`, cx, 330, '#ffd166', 27);
      burst(cx, 330, '#ffb347', 30);
    } else if (result.winner === KEEPER) {
      sounds.laneLose();
      if (result.flare) sounds.burn();
      floater(`Sable's lantern · you −${result.damage} ♥`, cx, 330, '#d3b8ff', 27);
      burst(cx, 330, '#8b5cf6', 30);
    } else {
      sounds.click();
      floater('tied — no lantern', cx, 330, '#cfd6c9', 25);
    }
    await sleep(880);
  }
  view.resolvingLane = -1;
  if (token !== gameToken) return;
  finishRound(state);
  if (state.phase === 'over') {
    view.screen = 'over';
    busy = false;
    if (state.winner === PLAYER) { sounds.victory(); burst(640, 300, '#ffd166', 60); }
    else sounds.defeat();
    return;
  }
  sounds.deal();
  const leader = state.leader === PLAYER ? 'You lead.' : 'Sable leads.';
  showBanner(`Round ${state.round}`, state.round > 8
    ? 'Sudden death — the table burns you both.'
    : `${leader} Fresh wind on every lane.`);
  refreshHint();
  if (state.turn === KEEPER) {
    await sleep(900);
    if (token !== gameToken) return;
    await keeperPlay(token);
  } else {
    busy = false;
  }
}

// --- input intents ---
function onHover(x, y) {
  view.hoverCard = -1;
  view.hoverKeeper = -1;
  view.hoverLane = -1;
  view.hoverButton = null;
  if (view.screen === 'title') {
    for (const btn of titleButtons()) if (inRect(x, y, btn)) view.hoverButton = btn.id;
    return;
  }
  if (view.screen === 'over') {
    for (const btn of overButtons()) if (inRect(x, y, btn)) view.hoverButton = btn.id;
    return;
  }
  const { state } = view;
  if (!state) return;
  state.sides[PLAYER].hand.forEach((card, i) => {
    if (inRect(x, y, playerCardRect(i, state.sides[PLAYER].hand.length))) view.hoverCard = i;
  });
  state.sides[KEEPER].hand.forEach((card, i) => {
    if (inRect(x, y, opponentCardRect(i, state.sides[KEEPER].hand.length))) view.hoverKeeper = i;
  });
  for (let i = 0; i < 3; i += 1) if (inRect(x, y, laneRect(i))) view.hoverLane = i;
  canvas.style.cursor = view.hoverCard >= 0 || view.hoverLane >= 0 ? 'pointer' : 'default';
}

function onClick(x, y) {
  if (view.frozen) return;
  if (view.screen === 'title') {
    for (const btn of titleButtons()) {
      if (!inRect(x, y, btn)) continue;
      if (btn.id === 'start') { sounds.click(); startGame(); }
      else { view.difficulty = btn.id.slice(5); sounds.select(); }
      return;
    }
    return;
  }
  if (view.screen === 'over') {
    for (const btn of overButtons()) {
      if (!inRect(x, y, btn)) continue;
      sounds.click();
      if (btn.id === 'rematch') startGame();
      else { gameToken += 1; view.screen = 'title'; }
      return;
    }
    return;
  }
  const { state } = view;
  if (!state || busy) return;
  let clickedCard = -1;
  state.sides[PLAYER].hand.forEach((card, i) => {
    if (inRect(x, y, playerCardRect(i, state.sides[PLAYER].hand.length))) clickedCard = i;
  });
  if (clickedCard >= 0 && state.turn === PLAYER && state.phase === 'play') {
    if (view.selected === clickedCard) {
      playerPlay(view.focusLane); // second click: lay it in the focused lane
    } else {
      view.selected = clickedCard;
      sounds.select();
      refreshHint();
    }
    return;
  }
  for (let i = 0; i < 3; i += 1) {
    if (inRect(x, y, laneRect(i))) { playerPlay(i); return; }
  }
}

function onKey(key) {
  if (view.frozen) return;
  if (key === 'm' || key === 'M') {
    setMuted(!isMuted());
    view.muted = isMuted();
    return;
  }
  if (view.screen === 'title') {
    const order = ['apprentice', 'keeper', 'master'];
    const idx = order.indexOf(view.difficulty);
    if (key === 'ArrowLeft') view.difficulty = order[(idx + 2) % 3];
    else if (key === 'ArrowRight') view.difficulty = order[(idx + 1) % 3];
    else if (key === 'Enter' || key === ' ') startGame();
    return;
  }
  if (view.screen === 'over') {
    if (key === 'r' || key === 'R' || key === 'Enter') startGame();
    else if (key === 'Escape' || key === 't' || key === 'T') { gameToken += 1; view.screen = 'title'; }
    return;
  }
  const { state } = view;
  if (!state || busy) return;
  if (key >= '1' && key <= '5') {
    const idx = Number(key) - 1;
    if (idx < state.sides[PLAYER].hand.length && state.turn === PLAYER) {
      view.selected = idx;
      sounds.select();
      refreshHint();
    }
  } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
    view.focusLane = (view.focusLane + 2) % 3;
  } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
    view.focusLane = (view.focusLane + 1) % 3;
  } else if (key === 'Enter' || key === ' ') {
    playerPlay(view.focusLane);
  } else if (key === 'Escape') {
    view.selected = -1;
    refreshHint();
  }
}

attachInput(canvas, { onHover, onClick, onKey });

// --- frame loop ---
let last = performance.now();
let frames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!view.frozen) {
    view.time += dt;
    if (view.flying) view.flying.t += dt / 0.38;
    for (const fl of view.floaters) fl.t += dt;
    view.floaters = view.floaters.filter((fl) => fl.t < fl.dur);
    for (const p of view.particles) p.t += dt;
    view.particles = view.particles.filter((p) => p.t < p.dur);
    if (view.banner) {
      view.banner.t += dt;
      if (view.banner.t > 1.9) view.banner = null;
    }
  }
  drawScene(ctx, view);
  frames += 1;
  if (view.frozen && frames >= 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageShot(view, shot, baseSeed);
window.__glass = { view, startGame };
requestAnimationFrame(frame);
