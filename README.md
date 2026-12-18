# card-game-20261218

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/nana-radiant/card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/nana-radiant/card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

## Paper Cranes & Thunder

An origami card duel beneath a paper sky. You are a paper-folder facing the
Storm Keeper's court across a lacquered table: three rivals (The Kite Runner,
The Ink Widow, The Storm Keeper), a deck that grows by drafting after every
victory, and one signature rule — **folding**.

### How it plays

- Three shared lanes — the Dawn, Cross and Storm Winds — each hold one stack
  of your cards and one of the rival's. **Paper** is your energy: it refills
  every turn and grows by 1, up to 8. Cards cost 1–6.
- **Fold:** play a card onto your stack in a lane where the top card shares its
  shape (crane, frog, boat, kite — stars are wild) and the whole stack's power
  multiplies ×2, then ×3 for a Triple Crease, crease lines and all. Lay a
  different shape across the crease and the fold breaks.
- **Unfold:** play a counter-shape — crane > frog > boat > kite > crane — into
  a lane where the rival's top card is the shape it counters, and their stack
  loses its fold multiplier before the clash.
- **Clash:** end your turn and each lane compares power; the stronger side
  deals the difference to the other's life (shields absorb first, a wind
  carries at most 6, an uncontested lane lands only half). After a contested
  clash the top card of each stack tears away to the discard, so no fold is
  forever.
- The rival's hand and its next plays are **telegraphed face-up as intent** —
  plan around them, or blot a telegraphed card away with Ink. Effects include
  drawing, gaining Paper, mending life, thunder strikes, lane shields, gusts
  that slide a stack to a calmer lane, copying the rival's top card, and more,
  across a pool of 34 cards.
- Beat a rival and **draft** one of three offered cards into your deck;
  campaign progress and your deck persist in `localStorage`. Win/loss screens
  report turns, folds, damage, lane-win accuracy and a 1–3 star rating.
- Juice: hover lift and tilt, fold/unfold animations, floating damage, paper
  scraps and rain that thickens as your life falls, and synthesized WebAudio
  (paper rustle, fold snap, thunder) with a mute toggle. Zero external
  requests — all art is CSS/SVG/canvas drawn in code.

### Controls

Click a hand card, then click a glowing lane. Keyboard: `1`–`5` select a
card, `Q`/`W`/`E` (or arrow keys + `Enter`) choose a lane, `Space` ends the
turn, `M` mutes, `Esc`/`P` pauses.

Deterministic screenshot hooks: `?shot=title|play|win|loss&seed=7`.

## Run it

```sh
node serve.ts          # serves game/ — open the local address it prints
MAKEFUN_OUTPUT_DIR=out node main.ts   # copies game/ + screenshots/ and builds the dossier
```

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
