# Glass Lanterns

An open-hand card duel for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/brianwang1226/glass-lanterns/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/brianwang1226/glass-lanterns/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Both hands lie face up on the glass table. You duel Keeper Sable over three
lantern lanes, and because nothing is hidden, every card is a threat you can
read — and a bluff you can call. Her Flare is coming; the only question is
which lane she will burn, and whether your Spark is better spent pairing
now or saved to steal the last lantern of the round.

## How to play

Each round, three lanes are lit, each with a wind suit (Ember, Tide, Leaf
or Star). You and Sable take turns laying one card into a lane: three plays
each per round, at most two of your cards in any lane, and the rest of your
five-card hand carries over. Then the lanes resolve left to right.

Lane power is the card values plus bonuses, all shown on the table:

- a card matching its lane's wind suit: **+2**
- two cards of the same suit in a lane (a pair): **+2**
- two cards of the same value (twins): **+3**
- a **Spark** (value 1) is wild: it matches every wind and pairs with anything
- a **Flare** (value 9) burns for **+1** extra damage when it wins its lane

Win a lane to take its lantern; the loser takes damage equal to the margin
(capped at 6, plus Flare burn). Reduce Sable from 38 life to 0, or hold
more lanterns after round 8. Tied lanterns go to sudden death, where the
table burns both duelists every round. If both duelists fall in the same
exchange, the one with more life left wins; dead even on life and
lanterns, the challenger keeps the light.

Sable reads your open hand: she flips lanes you lead, rides the wind, pairs
suits and refuses to waste a Flare on a lane already won. Pick her wits on
the title screen — Apprentice, Keeper, or Master (who prices in your best
reply before she commits).

## Controls

- Mouse: click a card, then click a lane (click the card again to lay it in
  the focused lane)
- Keys 1–5: pick a card · ← →: choose a lane · Enter/Space: play it
- Esc: put the card back · M: sound on/off · R: rematch after the duel

## Run it

```
node serve.ts
# open http://localhost:8080
```

Or just open `game/index.html` in a desktop browser. No build step, no
library, no network: every sound is synthesised WebAudio and every picture
is drawn on a canvas. `node main.ts` (Node 22) writes `game/`,
`screenshots/` and `dossier.json` to `/output` (or `MAKEFUN_OUTPUT_DIR`)
for the make.fun hand-in.

## Structure

- `game/src/random.js` — seeded randomness (same seed, same duel)
- `game/src/cards.js` — the four suits, the deck, lane power breakdowns
- `game/src/engine.js` — the rules: rounds, lanes, resolution, winning
- `game/src/ai.js` — Keeper Sable's brain and her readable threats
- `game/src/audio.js` — synthesised paper, glass and lantern chimes
- `game/src/input.js` — mouse and keyboard, normalised to intents
- `game/src/render.js` — all drawing: table, cards, lanterns, screens
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — the state machine: title, duel, result
