// All drawing: the night-market table, the cards, the lanterns.
// Layout helpers are exported so input hit-testing uses the same rects.
import { cardName, isFlare, isSpark, laneBreakdown, suitById, SUITS } from './cards.js';
import { KEEPER, PLAYER, START_LIFE } from './engine.js';

export const W = 1280;
export const H = 720;
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

export const LANE_CENTERS = [272, 640, 1008];
export const laneRect = (i) => ({ x: LANE_CENTERS[i] - 168, y: 192, w: 336, h: 268 });
export function laneSlotRect(laneIndex, side, slot) {
  const cx = LANE_CENTERS[laneIndex] + (slot === 0 ? -42 : 42);
  const y = side === KEEPER ? 236 : 368;
  return { x: cx - 32, y, w: 64, h: 90 };
}
export function opponentCardRect(i, count) {
  const spacing = 90;
  const total = count * spacing - 12;
  return { x: 640 - total / 2 + i * spacing, y: 74, w: 78, h: 110 };
}
export function playerCardRect(i, count) {
  const spacing = 118;
  const total = count * spacing - 12;
  return { x: 640 - total / 2 + i * spacing, y: 546, w: 106, h: 150 };
}
export const titleButtons = () => [
  { id: 'diff-apprentice', x: 392, y: 512, w: 150, h: 44, label: 'Apprentice' },
  { id: 'diff-keeper', x: 565, y: 512, w: 150, h: 44, label: 'Keeper' },
  { id: 'diff-master', x: 738, y: 512, w: 150, h: 44, label: 'Master' },
  { id: 'start', x: 490, y: 580, w: 300, h: 58, label: 'Light the lanterns' },
];
export const overButtons = () => [
  { id: 'rematch', x: 420, y: 540, w: 200, h: 54, label: 'Rematch (R)' },
  { id: 'title', x: 660, y: 540, w: 200, h: 54, label: 'Title screen' },
];

const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
export { inRect };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { font = `16px ${SANS}`, color = '#f3ead8', align = 'center', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

// --- suit glyphs, drawn as shapes so suits read by colour AND form ---
export function drawSuitGlyph(ctx, suitId, cx, cy, size, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const s = size;
  if (suitId === 'ember') { // flame
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.62, s * 0.55, 0, s * 0.95);
    ctx.bezierCurveTo(-s * 0.62, s * 0.55, -s * 0.75, -s * 0.25, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,235,190,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.25);
    ctx.bezierCurveTo(s * 0.38, s * 0.15, s * 0.3, s * 0.6, 0, s * 0.85);
    ctx.bezierCurveTo(-s * 0.3, s * 0.6, -s * 0.38, s * 0.15, 0, -s * 0.25);
    ctx.fill();
  } else if (suitId === 'tide') { // wave
    ctx.lineWidth = s * 0.34;
    ctx.lineCap = 'round';
    for (const dy of [-s * 0.45, s * 0.25]) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.95, dy);
      ctx.bezierCurveTo(-s * 0.45, dy - s * 0.65, s * 0.05, dy + s * 0.65, s * 0.5, dy);
      ctx.bezierCurveTo(s * 0.75, dy - s * 0.35, s * 0.9, dy - s * 0.2, s * 0.95, dy);
      ctx.stroke();
    }
  } else if (suitId === 'leaf') { // leaf
    ctx.rotate(-0.6);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.85, -s * 0.3, s * 0.7, s * 0.7, 0, s);
    ctx.bezierCurveTo(-s * 0.7, s * 0.7, -s * 0.85, -s * 0.3, 0, -s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,255,240,0.85)';
    ctx.lineWidth = s * 0.13;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.85);
    ctx.quadraticCurveTo(s * 0.12, 0, 0, s * 0.9);
    ctx.stroke();
  } else { // star
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLantern(ctx, cx, cy, r, color, lit = true) {
  ctx.save();
  if (lit) {
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 3.2);
    glow.addColorStop(0, color + 'cc');
    glow.addColorStop(1, color + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffe9b8' : '#4a4a58';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.82, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit ? color : '#33333f';
  ctx.lineWidth = 2;
  for (const k of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(2, r * 0.82 * Math.abs(k) + 2), r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#2b2135';
  ctx.fillRect(cx - r * 0.4, cy - r - 5, r * 0.8, 6);
  ctx.fillRect(cx - r * 0.4, cy + r - 1, r * 0.8, 6);
  ctx.restore();
}

export function drawCard(ctx, rect, card, opts = {}) {
  const { x, y, w, h } = rect;
  const suit = suitById(card.suit);
  ctx.save();
  if (opts.angle) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(opts.angle);
    ctx.translate(-w / 2, -h / 2);
  } else {
    ctx.translate(x, y);
  }
  ctx.shadowColor = opts.glow ? suit.glow : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.glow ? 26 : 10;
  ctx.shadowOffsetY = opts.glow ? 0 : 5;
  const face = ctx.createLinearGradient(0, 0, 0, h);
  face.addColorStop(0, '#fffaf0');
  face.addColorStop(1, '#f3e5c8');
  roundRect(ctx, 0, 0, w, h, 10);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.strokeStyle = opts.selected ? '#ffd166' : suit.color;
  ctx.stroke();
  roundRect(ctx, 5, 5, w - 10, h - 10, 7);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = suit.color + '88';
  ctx.stroke();
  // value + suit, top-left and mirrored bottom-right
  const vSize = Math.round(w * 0.34);
  text(ctx, String(card.value), w * 0.2, h * 0.15, {
    font: `bold ${vSize}px ${SERIF}`, color: suit.deep,
  });
  drawSuitGlyph(ctx, card.suit, w * 0.2, h * 0.34, w * 0.11, suit.color);
  ctx.save();
  ctx.translate(w, h);
  ctx.rotate(Math.PI);
  text(ctx, String(card.value), w * 0.2, h * 0.15, {
    font: `bold ${vSize}px ${SERIF}`, color: suit.deep,
  });
  ctx.restore();
  // centre art
  const artGlow = ctx.createRadialGradient(w / 2, h * 0.52, 2, w / 2, h * 0.52, w * 0.42);
  artGlow.addColorStop(0, suit.glow + 'aa');
  artGlow.addColorStop(1, suit.glow + '00');
  ctx.fillStyle = artGlow;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.52, w * 0.42, 0, Math.PI * 2);
  ctx.fill();
  drawSuitGlyph(ctx, card.suit, w / 2, h * 0.52, w * 0.27, suit.color);
  // name strip (the big corner numbers already carry the value)
  const strip = w < 100
    ? (isSpark(card) ? 'Spark' : isFlare(card) ? 'Flare' : suit.name)
    : (isSpark(card) ? `${suit.name} Spark`
      : isFlare(card) ? `${suit.name} Flare` : suit.name);
  text(ctx, strip, w * 0.4, h * 0.88, {
    font: `bold ${Math.max(11, Math.round(w * 0.125))}px ${SANS}`, color: suit.deep,
  });
  if (isSpark(card)) {
    text(ctx, 'WILD', w * 0.78, h * 0.13, {
      font: `bold ${Math.max(10, Math.round(w * 0.12))}px ${SANS}`, color: '#b8860b',
    });
  }
  if (isFlare(card)) {
    text(ctx, '+1 BURN', w * 0.7, h * 0.13, {
      font: `bold ${Math.max(9, Math.round(w * 0.105))}px ${SANS}`, color: '#c33d17',
    });
  }
  if (opts.dim) {
    roundRect(ctx, 0, 0, w, h, 10);
    ctx.fillStyle = 'rgba(16,18,32,0.45)';
    ctx.fill();
  }
  ctx.restore();
}

function drawBackground(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#141830');
  sky.addColorStop(0.55, '#1d1b3a');
  sky.addColorStop(1, '#120f26');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // stars
  ctx.fillStyle = '#cfd8ff';
  for (let i = 0; i < 90; i += 1) {
    const sx = (i * 173) % W;
    const sy = (i * 97) % 300;
    ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // hanging lanterns along the top
  const cols = ['#e4572e', '#ffb347', '#8b5cf6', '#2e86e4', '#3fae5a'];
  for (let i = 0; i < 9; i += 1) {
    const cx = 70 + i * 142;
    const sway = Math.sin(time * 0.9 + i * 1.3) * 5;
    ctx.strokeStyle = 'rgba(200,190,220,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx + sway, 26);
    ctx.stroke();
    drawLantern(ctx, cx + sway, 42, 15, cols[i % cols.length]);
  }
  // the glass table
  const table = ctx.createRadialGradient(640, 380, 120, 640, 380, 760);
  table.addColorStop(0, '#274b5e');
  table.addColorStop(0.7, '#1b3547');
  table.addColorStop(1, '#12242f');
  roundRect(ctx, 14, 64, W - 28, H - 78, 26);
  ctx.fillStyle = table;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#8a6a3b';
  ctx.stroke();
  roundRect(ctx, 24, 74, W - 48, H - 98, 20);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255,220,160,0.25)';
  ctx.stroke();
  // drifting embers
  for (let i = 0; i < 36; i += 1) {
    const ex = (i * 211 + time * (14 + (i % 5) * 6)) % W;
    const ey = H - ((i * 137 + time * (22 + (i % 4) * 9)) % H);
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 2 + i * 2.1));
    ctx.fillStyle = i % 3 ? '#ffb347' : '#ffd9a0';
    ctx.beginPath();
    ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLifeBar(ctx, x, y, w, life, color) {
  roundRect(ctx, x, y, w, 16, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  const frac = Math.max(0, Math.min(1, life / START_LIFE));
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * frac, 12, 6);
    ctx.fillStyle = life <= 6 ? '#e4572e' : color;
    ctx.fill();
  }
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(255,235,200,0.5)';
  roundRect(ctx, x, y, w, 16, 8);
  ctx.stroke();
}

function drawLanternScore(ctx, x, y, count, color) {
  const shown = Math.min(Math.max(count, 0), 6);
  for (let i = 0; i < shown; i += 1) {
    drawLantern(ctx, x + i * 26, y, 9, color);
  }
  text(ctx, `× ${count}`, x + shown * 26 + 16, y + 1, {
    font: `bold 19px ${SANS}`, color: '#ffe9b8', align: 'left',
  });
}

function drawButton(ctx, btn, { active = false, hover = false, primary = false } = {}) {
  ctx.save();
  ctx.shadowColor = primary ? 'rgba(255,177,71,0.7)' : 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = primary || hover ? 18 : 8;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  const grad = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
  if (primary) { grad.addColorStop(0, '#ffb347'); grad.addColorStop(1, '#e4572e'); }
  else if (active) { grad.addColorStop(0, '#5b4a8a'); grad.addColorStop(1, '#3d2f66'); }
  else { grad.addColorStop(0, '#2c3358'); grad.addColorStop(1, '#1e2444'); }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = active || primary ? 2.6 : 1.6;
  ctx.strokeStyle = active || primary ? '#ffd166' : 'rgba(220,210,255,0.45)';
  ctx.stroke();
  text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, {
    font: `bold ${primary ? 21 : 17}px ${SANS}`,
    color: primary ? '#2b1408' : '#f3ead8',
  });
  ctx.restore();
}

function drawTable(ctx, view) {
  const { state, time } = view;
  const keeper = state.sides[KEEPER];
  const you = state.sides[PLAYER];

  // --- Keeper header ---
  drawLantern(ctx, 58, 112, 17, '#8b5cf6');
  text(ctx, 'KEEPER SABLE', 92, 96, { font: `bold 21px ${SERIF}`, color: '#e6dcff', align: 'left' });
  text(ctx, 'her hand lies face up — read it', 92, 120, { font: `13px ${SANS}`, color: '#b9b3d9', align: 'left' });
  drawLifeBar(ctx, 92, 132, 210, keeper.life, '#8b5cf6');
  text(ctx, `♥ ${Math.max(0, keeper.life)}`, 314, 141, { font: `bold 19px ${SANS}`, color: '#e6dcff', align: 'left' });
  text(ctx, 'lanterns', 92, 166, { font: `12px ${SANS}`, color: '#b9b3d9', align: 'left' });
  drawLanternScore(ctx, 168, 166, keeper.lanterns, '#8b5cf6');

  // round / decks, top right
  text(ctx, `ROUND ${state.round} / 8`, 1246, 96, { font: `bold 21px ${SERIF}`, color: '#ffe9b8', align: 'right' });
  text(ctx, `decks  you ${you.deck.length} · sable ${keeper.deck.length}`, 1246, 122, {
    font: `14px ${SANS}`, color: '#b9b3d9', align: 'right',
  });
  text(ctx, view.muted ? 'M — sound off' : 'M — sound on', 1246, 146, {
    font: `13px ${SANS}`, color: '#8f8ab5', align: 'right',
  });
  const turnLabel = state.phase === 'over'
    ? 'the duel is decided'
    : state.phase === 'resolve'
      ? 'the lanterns decide…'
      : state.turn === PLAYER ? 'your play' : 'Sable is choosing…';
  text(ctx, turnLabel, 1246, 170, { font: `bold 15px ${SANS}`, color: '#ffd166', align: 'right' });

  // --- Keeper's open hand ---
  keeper.hand.forEach((card, i) => {
    const r = opponentCardRect(i, keeper.hand.length);
    const lift = view.hoverKeeper === i ? -8 : 0;
    drawCard(ctx, { ...r, y: r.y + lift }, card, { glow: view.hoverKeeper === i });
  });

  // --- lanes ---
  state.lanes.forEach((lane, laneIndex) => {
    const r = laneRect(laneIndex);
    const wind = suitById(lane.wind);
    const isFocus = view.focusLane === laneIndex && state.phase === 'play' && state.turn === PLAYER;
    const isHover = view.hoverLane === laneIndex && view.selected >= 0;
    const resolving = state.phase === 'resolve' && view.resolvingLane === laneIndex;
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, 16);
    const laneGrad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    laneGrad.addColorStop(0, 'rgba(20,16,44,0.72)');
    laneGrad.addColorStop(1, 'rgba(16,34,44,0.72)');
    ctx.fillStyle = laneGrad;
    ctx.fill();
    ctx.lineWidth = isFocus || isHover || resolving ? 3.4 : 1.6;
    ctx.strokeStyle = resolving ? '#ffd166' : isFocus || isHover ? wind.glow : 'rgba(220,210,255,0.28)';
    ctx.stroke();
    ctx.restore();
    // wind banner
    drawLantern(ctx, r.x + 34, r.y + 24, 13, wind.color);
    drawSuitGlyph(ctx, lane.wind, r.x + 66, r.y + 24, 13, wind.color);
    text(ctx, `${wind.name} wind · ${wind.name} cards +2`, r.x + 88, r.y + 25, {
      font: `bold 16px ${SANS}`, color: wind.glow, align: 'left',
    });
    // slots
    for (const side of [KEEPER, PLAYER]) {
      for (let slot = 0; slot < 2; slot += 1) {
        const sr = laneSlotRect(laneIndex, side, slot);
        const card = lane.cards[side][slot];
        if (card) {
          if (!(view.flying && view.flying.card.id === card.id)) {
            drawCard(ctx, sr, card, { glow: resolving });
          }
        } else {
          roundRect(ctx, sr.x, sr.y, sr.w, sr.h, 9);
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = side === PLAYER && isFocus ? wind.glow : 'rgba(230,225,255,0.3)';
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
    // power totals
    const youBreak = laneBreakdown(lane.cards[PLAYER], lane.wind);
    const keeperBreak = laneBreakdown(lane.cards[KEEPER], lane.wind);
    const bonus = (b) => [
      b.wind ? `wind +${b.wind}` : '',
      b.pair ? `pair +${b.pair}` : '',
      b.twins ? `twins +${b.twins}` : '',
    ].filter(Boolean).join(' · ');
    text(ctx, String(keeperBreak.total), LANE_CENTERS[laneIndex] - 52, r.y + 144, {
      font: `bold 32px ${SERIF}`,
      color: keeperBreak.total > youBreak.total ? '#d3b8ff' : '#a49ec4',
    });
    text(ctx, '—', LANE_CENTERS[laneIndex], r.y + 144, { font: `bold 24px ${SERIF}`, color: '#8f8ab5' });
    text(ctx, String(youBreak.total), LANE_CENTERS[laneIndex] + 52, r.y + 144, {
      font: `bold 32px ${SERIF}`,
      color: youBreak.total > keeperBreak.total ? '#ffd166' : '#cfd6c9',
    });
    const youBonus = bonus(youBreak);
    const keeperBonus = bonus(keeperBreak);
    const bonusLine = [
      keeperBonus ? `Sable ${keeperBonus}` : '',
      youBonus ? `you ${youBonus}` : '',
    ].filter(Boolean).join('   ·   ');
    if (bonusLine) {
      text(ctx, bonusLine, LANE_CENTERS[laneIndex], r.y + 169, {
        font: `11.5px ${SANS}`, color: '#c9c2e4',
      });
    }
    // preview: what the selected card would make of this lane
    if (view.selected >= 0 && state.turn === PLAYER && state.phase === 'play'
        && lane.cards[PLAYER].length < 2 && you.hand[view.selected]) {
      const preview = laneBreakdown([...lane.cards[PLAYER], you.hand[view.selected]], lane.wind).total;
      text(ctx, `→ ${preview}`, LANE_CENTERS[laneIndex] + 100, r.y + 144, {
        font: `bold 20px ${SANS}`, color: preview > keeperBreak.total ? '#a7e8b0' : '#ffb3a0', align: 'left',
      });
    }
  });

  // --- message line ---
  text(ctx, view.message, 640, 482, { font: `bold 19px ${SERIF}`, color: '#ffe9b8' });
  text(ctx, view.hint, 640, 506, { font: `14px ${SANS}`, color: '#b9b3d9' });

  // --- your panel ---
  roundRect(ctx, 16, 540, 312, 164, 14);
  ctx.fillStyle = 'rgba(14,20,36,0.78)';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255,209,102,0.4)';
  ctx.stroke();
  text(ctx, 'YOU', 36, 566, { font: `bold 21px ${SERIF}`, color: '#ffe9b8', align: 'left' });
  drawLifeBar(ctx, 36, 584, 200, you.life, '#ffb347');
  text(ctx, `♥ ${Math.max(0, you.life)}`, 248, 593, { font: `bold 19px ${SANS}`, color: '#ffe9b8', align: 'left' });
  text(ctx, 'lanterns', 36, 622, { font: `12px ${SANS}`, color: '#b9b3d9', align: 'left' });
  drawLanternScore(ctx, 112, 622, you.lanterns, '#ffb347');
  text(ctx, `plays left this round: ${3 - state.playsMade[PLAYER]}`, 36, 652, {
    font: `14px ${SANS}`, color: '#cfd6c9', align: 'left',
  });
  text(ctx, 'win a lane: foe burns the margin', 36, 678, {
    font: `13px ${SANS}`, color: '#8f8ab5', align: 'left',
  });

  // --- selected card / rules panel ---
  roundRect(ctx, 952, 540, 312, 164, 14);
  ctx.fillStyle = 'rgba(14,20,36,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,210,255,0.3)';
  ctx.stroke();
  const sel = view.selected >= 0 ? you.hand[view.selected] : null;
  if (sel) {
    text(ctx, cardName(sel), 972, 566, { font: `bold 20px ${SERIF}`, color: '#ffe9b8', align: 'left' });
    const lines = [
      `power ${sel.value}${isSpark(sel) ? ' · wild suit, pairs with anything' : ''}`,
      isFlare(sel) ? 'winning its lane burns +1 extra' : 'matches its wind suit for +2',
      'same-suit pair +2 · twin values +3',
      'click a lane, or ← → then Enter',
    ];
    lines.forEach((line, i) => text(ctx, line, 972, 596 + i * 26, {
      font: `14px ${SANS}`, color: '#cfd6c9', align: 'left',
    }));
  } else {
    text(ctx, 'HOW A LANE IS WON', 972, 566, { font: `bold 17px ${SERIF}`, color: '#ffe9b8', align: 'left' });
    const lines = [
      'lay 3 cards a round, 2 per lane at most',
      'wind suit +2 · same-suit pair +2',
      'twin values +3 · Spark is wild',
      'keys 1-5 pick · ← → lane · Enter play',
    ];
    lines.forEach((line, i) => text(ctx, line, 972, 596 + i * 26, {
      font: `14px ${SANS}`, color: '#cfd6c9', align: 'left',
    }));
  }

  // --- your hand ---
  you.hand.forEach((card, i) => {
    const r = playerCardRect(i, you.hand.length);
    const raised = view.selected === i ? -26 : view.hoverCard === i ? -14 : 0;
    const angle = (i - (you.hand.length - 1) / 2) * 0.035;
    drawCard(ctx, { ...r, y: r.y + raised }, card, {
      selected: view.selected === i,
      glow: view.selected === i || view.hoverCard === i,
      angle,
      dim: state.turn !== PLAYER || state.phase !== 'play',
    });
    text(ctx, String(i + 1), r.x + r.w / 2, r.y + r.h + 12 + raised, {
      font: `bold 13px ${SANS}`, color: '#8f8ab5',
    });
  });

  // flying card on top
  if (view.flying) {
    const f = view.flying;
    const t = Math.min(1, f.t);
    const ease = 1 - (1 - t) * (1 - t);
    const x = f.from.x + (f.to.x - f.from.x) * ease;
    const y = f.from.y + (f.to.y - f.from.y) * ease - Math.sin(ease * Math.PI) * 46;
    const w = f.from.w + (f.to.w - f.from.w) * ease;
    const h = f.from.h + (f.to.h - f.from.h) * ease;
    drawCard(ctx, { x, y, w, h }, f.card, { glow: true, angle: (1 - ease) * f.spin });
  }

  // floaters (damage, lantern won)
  for (const fl of view.floaters) {
    const a = Math.max(0, 1 - fl.t / fl.dur);
    text(ctx, fl.str, fl.x, fl.y - fl.t * 44, {
      font: `bold ${fl.size}px ${SERIF}`, color: fl.color, alpha: a,
    });
  }
  // burst particles
  for (const p of view.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.dur);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * p.t, p.y + p.vy * p.t + 130 * p.t * p.t, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (view.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, view.banner.t * 3) * Math.max(0, 1 - Math.max(0, view.banner.t - 1.1));
    roundRect(ctx, 390, 300, 500, 92, 16);
    ctx.fillStyle = 'rgba(16,14,38,0.88)';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#ffd166';
    ctx.stroke();
    text(ctx, view.banner.title, 640, 332, { font: `bold 36px ${SERIF}`, color: '#ffe9b8' });
    text(ctx, view.banner.sub, 640, 366, { font: `16px ${SANS}`, color: '#cfd6c9' });
    ctx.restore();
  }
  void time;
}

function drawTitle(ctx, view) {
  const { time } = view;
  // a fan of the four suits behind the title
  const fan = [
    { suit: 'ember', value: 9 }, { suit: 'tide', value: 7 },
    { suit: 'leaf', value: 5 }, { suit: 'star', value: 1 },
  ];
  fan.forEach((card, i) => {
    const bob = Math.sin(time * 1.4 + i * 1.1) * 6;
    drawCard(ctx, { x: 442 + i * 104, y: 196 + bob, w: 92, h: 130 }, card, {
      angle: (i - 1.5) * 0.14, glow: true,
    });
  });
  drawLantern(ctx, 210, 250, 34, '#ffb347');
  drawLantern(ctx, 1070, 250, 34, '#8b5cf6');
  drawLantern(ctx, 300, 420, 22, '#e4572e');
  drawLantern(ctx, 980, 420, 22, '#2e86e4');
  text(ctx, 'GLASS LANTERNS', 640, 128, { font: `bold 74px ${SERIF}`, color: '#ffe9b8' });
  text(ctx, 'an open-hand card duel against Keeper Sable', 640, 172, {
    font: `italic 21px ${SERIF}`, color: '#cfc8ee',
  });
  const rules = [
    'Both hands lie face up. Three lantern lanes, each with a wind suit.',
    'Lay 3 cards a round — wind +2, same-suit pair +2, twin values +3, Spark wild.',
    'Win a lane to take its lantern; the loser burns the margin. First to 0 life falls,',
    'or hold more lanterns after round 8.',
  ];
  rules.forEach((line, i) => text(ctx, line, 640, 372 + i * 27, {
    font: `17px ${SANS}`, color: '#e8e2f2',
  }));
  text(ctx, 'Sable\'s wits:', 640, 492, { font: `bold 15px ${SANS}`, color: '#b9b3d9' });
  for (const btn of titleButtons()) {
    const isDiff = btn.id.startsWith('diff-');
    drawButton(ctx, btn, {
      primary: btn.id === 'start',
      active: isDiff && view.difficulty === btn.id.slice(5),
      hover: view.hoverButton === btn.id,
    });
  }
  // suit legend
  SUITS.forEach((suit, i) => {
    const x = 452 + i * 128;
    drawSuitGlyph(ctx, suit.id, x, 660, 12, suit.color);
    text(ctx, suit.name, x + 20, 661, { font: `bold 15px ${SANS}`, color: suit.glow, align: 'left' });
  });
  text(ctx, 'mouse or keys 1-5 · ← → · Enter      M sound', 640, 692, {
    font: `14px ${SANS}`, color: '#8f8ab5',
  });
}

function drawOver(ctx, view) {
  drawTable(ctx, view);
  const { state } = view;
  const won = state.winner === PLAYER;
  ctx.fillStyle = 'rgba(10,10,26,0.66)';
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 330, 150, 620, 440, 22);
  const grad = ctx.createLinearGradient(0, 150, 0, 590);
  grad.addColorStop(0, won ? '#2c2a55' : '#33203a');
  grad.addColorStop(1, '#171430');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = won ? '#ffd166' : '#8b5cf6';
  ctx.stroke();
  drawLantern(ctx, 640, 238, 40, won ? '#ffb347' : '#8b5cf6', won);
  text(ctx, won ? 'VICTORY' : 'DEFEAT', 640, 330, {
    font: `bold 64px ${SERIF}`, color: won ? '#ffe9b8' : '#d3b8ff',
  });
  text(ctx, state.winReason, 640, 382, { font: `italic 19px ${SERIF}`, color: '#e8e2f2' });
  const you = state.sides[PLAYER];
  const keeper = state.sides[KEEPER];
  const rows = [
    [`lanterns`, `${you.lanterns} — ${keeper.lanterns}`],
    [`life left`, `${Math.max(0, you.life)} — ${Math.max(0, keeper.life)}`],
    [`rounds`, `${state.round}`],
    [`biggest margin`, `${state.stats.biggestMargin}`],
    [`damage dealt`, `${state.stats.damageDealt[PLAYER]} — ${state.stats.damageDealt[KEEPER]}`],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 545, 420 + i * 24, { font: `15px ${SANS}`, color: '#b9b3d9', align: 'right' });
    text(ctx, value, 575, 420 + i * 24, { font: `bold 16px ${SANS}`, color: '#ffe9b8', align: 'left' });
  });
  for (const btn of overButtons()) {
    drawButton(ctx, btn, { primary: btn.id === 'rematch', hover: view.hoverButton === btn.id });
  }
}

export function drawScene(ctx, view) {
  drawBackground(ctx, view.time);
  if (view.screen === 'title') drawTitle(ctx, view);
  else if (view.screen === 'over') drawOver(ctx, view);
  else drawTable(ctx, view);
}
