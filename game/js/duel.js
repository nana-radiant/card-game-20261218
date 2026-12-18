// duel.js — the duel engine: lanes, folding/stacking, Paper, clash damage,
// effects, and the rival AI with telegraphed intent.
//
// Rules in brief:
//  - 3 shared lanes (Winds). Each side keeps one stack of cards per lane.
//  - FOLD: play a card whose shape matches your stack's top card (star is
//    wild) and the stack's power multiplies: x2, then x3 (Triple Crease).
//    A non-matching shape breaks the fold back to x1.
//  - UNFOLD: play a counter-shape (crane>frog>boat>kite>crane, star wild)
//    into a lane where the rival's top card is the shape it counters, and
//    the rival stack loses its fold multiplier.
//  - End of your turn the lanes clash: higher lane power deals the
//    difference to the other duellist's life (shields absorb first).
//  - The rival's next plays are planned in advance and shown face-up as
//    intent; after the clash it plays exactly those cards.

import { cardById, buildDeck, makeInstance, shapesFold, shapeCounters } from './cards.js';

export const LANE_NAMES = ['Dawn Wind', 'Cross Wind', 'Storm Wind'];
export const HAND_LIMIT = 7;
export const PAPER_CAP = 8;

function emptyStack() { return { cards: [], mult: 1, bonus: 0 }; }
export function stackBase(stack) {
  return stack.cards.reduce((sum, inst) => sum + cardById(inst.id).power, 0) + stack.bonus;
}
export function stackPower(stack) { return stackBase(stack) * stack.mult; }
export function topCard(stack) {
  return stack.cards.length ? cardById(stack.cards[stack.cards.length - 1].id) : null;
}

function makeSide(life, deckIds, rng, startPaper) {
  const deck = buildDeck(deckIds, rng);
  return {
    life, maxLife: life, deck, hand: deck.splice(0, 5), discard: [],
    paper: startPaper, maxPaper: startPaper,
  };
}

export function createDuel({ playerDeck, rival, rng }) {
  const state = {
    rng, rival, turn: 1, over: false, winner: null,
    player: makeSide(30, playerDeck, rng, 3),
    foe: makeSide(rival.life, rival.deck, rng, 3),
    lanes: LANE_NAMES.map((name) => ({
      name, player: emptyStack(), foe: emptyStack(),
      shield: { player: 0, foe: 0 },
    })),
    intent: [], log: [],
    stats: { folds: 0, damage: 0, laneWins: 0, laneClashes: 0, cardsPlayed: 0 },
  };
  log(state, `The duel begins. ${rival.name} bows across the lacquered table.`);
  log(state, 'Fold same shapes to multiply a lane. Counter-shapes unfold the rival.');
  state.intent = planIntent(state);
  return state;
}

export function log(state, text, kind = '') {
  state.log.push({ text, kind });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

function drawCards(state, side, n, who) {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (!side.deck.length) {
      if (!side.discard.length) break;
      side.deck = side.discard.splice(0);
      for (let k = side.deck.length - 1; k > 0; k--) {
        const j = Math.floor(state.rng() * (k + 1));
        [side.deck[k], side.deck[j]] = [side.deck[j], side.deck[k]];
      }
      log(state, `${who} reshuffles the discard into a fresh deck.`);
    }
    if (side.hand.length >= HAND_LIMIT) break;
    side.hand.push(side.deck.pop());
    drawn++;
  }
  return drawn;
}

function checkEnd(state) {
  if (state.over) return;
  if (state.foe.life <= 0) { state.over = true; state.winner = 'player'; }
  else if (state.player.life <= 0) { state.over = true; state.winner = 'foe'; }
}

// Play hand[handIndex] of `sideKey` ('player' | 'foe') into a lane.
// Returns an event summary for sound/animation, or { ok:false, reason }.
export function playCard(state, sideKey, handIndex, laneIndex) {
  const side = state[sideKey];
  const otherKey = sideKey === 'player' ? 'foe' : 'player';
  const other = state[otherKey];
  const inst = side.hand[handIndex];
  if (!inst || state.over) return { ok: false, reason: 'no card' };
  const card = cardById(inst.id);
  if (card.cost > side.paper) return { ok: false, reason: 'not enough Paper' };
  const lane = state.lanes[laneIndex];
  const stack = lane[sideKey];
  const foeStack = lane[otherKey];
  const who = sideKey === 'player' ? 'You' : state.rival.name;
  const event = { ok: true, card, lane: laneIndex, side: sideKey, folded: false, unfolded: false, effect: card.effect.kind };

  side.paper -= card.cost;
  side.hand.splice(handIndex, 1);
  if (sideKey === 'player') state.stats.cardsPlayed++;

  // --- fold / break ---
  const top = topCard(stack);
  if (top && shapesFold(card.shape, top.shape)) {
    const before = stack.mult;
    stack.mult = Math.min(3, stack.mult + 1);
    event.folded = stack.mult > before;
    if (sideKey === 'player' && event.folded) state.stats.folds++;
    log(state, event.folded
      ? `${who} folded ${card.name} upon ${top.name} — ${lane.name} x${stack.mult}${stack.mult === 3 ? ' (Triple Crease!)' : ''}`
      : `${who} deepened the crease with ${card.name} — ${lane.name} stays x3.`, 'fold');
  } else {
    if (top && stack.mult > 1) log(state, `${who} laid ${card.name} across the crease — ${lane.name} fold broken.`);
    else log(state, `${who} played ${card.name} to ${lane.name}.`);
    stack.mult = 1;
  }
  stack.cards.push(inst);

  // --- counter-shape unfold ---
  const foeTop = topCard(foeStack);
  if (foeTop && foeStack.mult > 1 && shapeCounters(card.shape, foeTop.shape)) {
    foeStack.mult = 1;
    event.unfolded = true;
    log(state, `${card.name} counters ${foeTop.name} — the rival stack in ${lane.name} unfolds!`, 'unfold');
  }

  // --- effect ---
  const { kind, amount } = card.effect;
  if (kind === 'draw') {
    const n = drawCards(state, side, amount, who);
    if (n) log(state, `${card.name}: ${who} drew ${n} card${n > 1 ? 's' : ''}.`);
  } else if (kind === 'paper') {
    side.paper += amount;
    log(state, `${card.name}: +${amount} Paper.`);
  } else if (kind === 'mend') {
    const healed = Math.min(amount, side.maxLife - side.life);
    side.life += healed;
    log(state, `${card.name}: ${who} mended ${healed} life.`, 'mend');
  } else if (kind === 'thunder') {
    other.life -= amount;
    if (sideKey === 'player') state.stats.damage += amount;
    log(state, `Thunder! ${card.name} struck for ${amount}.`, 'thunder');
  } else if (kind === 'ink') {
    if (other.hand.length) {
      const idx = Math.floor(state.rng() * other.hand.length);
      const [lost] = other.hand.splice(idx, 1);
      other.discard.push(lost);
      state.intent = state.intent.filter((p) => p.uid !== lost.uid);
      log(state, `Ink! ${cardById(lost.id).name} was blotted from the ${otherKey === 'player' ? 'your' : 'rival'} hand.`, 'ink');
    }
  } else if (kind === 'shield') {
    lane.shield[sideKey] += amount;
    log(state, `${card.name} shields ${lane.name} for ${amount}.`, 'shield');
  } else if (kind === 'crease') {
    stack.bonus += amount;
    log(state, `${card.name} presses a deeper crease: +${amount} power in ${lane.name}.`, 'fold');
  } else if (kind === 'copy') {
    if (foeTop) {
      side.hand.push(makeInstance(foeTop.id));
      log(state, `${card.name} copies ${foeTop.name} into ${sideKey === 'player' ? 'your' : 'the rival'} hand.`);
    } else {
      drawCards(state, side, 1, who);
      log(state, `${card.name} found nothing to copy and drew a card.`);
    }
  } else if (kind === 'gust') {
    const options = [0, 1, 2].filter((i) => i !== laneIndex);
    options.sort((a, b) => stackPower(state.lanes[a][otherKey]) - stackPower(state.lanes[b][otherKey]));
    const dest = state.lanes[options[0]];
    const moving = lane[sideKey];
    if (dest[sideKey].cards.length) {
      dest[sideKey].cards.push(...moving.cards);
      dest[sideKey].bonus += moving.bonus;
      dest[sideKey].mult = Math.max(dest[sideKey].mult, moving.mult);
    } else {
      dest[sideKey] = moving;
    }
    lane[sideKey] = emptyStack();
    event.gustTo = options[0];
    log(state, `A gust slides the ${lane.name} stack into ${dest.name}.`, 'gust');
  }

  checkEnd(state);
  return event;
}

// Lane clash at the end of the player's turn. Returns per-lane results.
// Attrition keeps stacks honest: after a clash the top card of each stack
// in a contested lane tears away to its owner's discard, and a fold cannot
// outlive the paper holding it (multiplier capped by remaining cards).
export function clashLanes(state) {
  const results = [];
  state.lanes.forEach((lane, i) => {
    const p = stackPower(lane.player);
    const f = stackPower(lane.foe);
    const diff = p - f;
    let dealt = 0; let taken = 0;
    // An uncontested lane only lands half its power (rounded down): paper
    // with nothing to push against drifts past instead of striking true.
    // A wind can only carry so much thunder: clash damage caps at 6 a lane.
    const rawWin = Math.min(6, f === 0 ? Math.floor(diff / 2) : diff);
    const rawLose = Math.min(6, p === 0 ? Math.floor(-diff / 2) : -diff);
    if (diff > 0) {
      dealt = Math.min(Math.max(0, state.foe.life), Math.max(0, rawWin - lane.shield.foe));
      state.foe.life -= dealt;
      state.stats.damage += dealt;
      state.stats.laneWins++; state.stats.laneClashes++;
      log(state, `${lane.name}: your ${p} beats ${f} — ${dealt} damage${f === 0 ? ' (uncontested, halved)' : ''}${lane.shield.foe ? ` (${lane.shield.foe} shielded)` : ''}.`, 'clash-win');
    } else if (diff < 0) {
      taken = Math.max(0, rawLose - lane.shield.player);
      state.player.life -= taken;
      state.stats.laneClashes++;
      log(state, `${lane.name}: rival ${f} beats your ${p} — you take ${taken}${p === 0 ? ' (uncontested, halved)' : ''}${lane.shield.player ? ` (${lane.shield.player} shielded)` : ''}.`, 'clash-lose');
    } else if (p > 0) {
      log(state, `${lane.name}: ${p} against ${f} — perfectly balanced, no damage.`);
    }
    lane.shield.player = 0; lane.shield.foe = 0;
    if (p > 0 && f > 0) {
      for (const sideKey of ['player', 'foe']) {
        const stack = lane[sideKey];
        const torn = stack.cards.pop();
        if (torn) state[sideKey].discard.push(torn);
        stack.mult = Math.min(stack.mult, Math.max(1, stack.cards.length));
        if (!stack.cards.length) stack.bonus = 0;
      }
    }
    results.push({ lane: i, playerPower: p, foePower: f, dealt, taken });
  });
  checkEnd(state);
  return results;
}

// Score a hypothetical rival play; `quality` (0..1) is how clearly the rival
// sees folds and counters, the rest is noise. Weak rivals blunder, the Storm
// Keeper almost never does.
function scorePlay(state, card, laneIndex, sim, quality) {
  const lane = sim[laneIndex];
  let score = card.power;
  if (lane.foeTop && shapesFold(card.shape, lane.foeTop)) {
    score += lane.foeBase * (0.4 + quality); // folding multiplies what is there
  }
  if (lane.playerTop && lane.playerMult > 1 && shapeCounters(card.shape, lane.playerTop)) {
    score += lane.playerBase * (lane.playerMult - 1) * (0.3 + quality);
  }
  // Contest lanes the player is winning, especially uncontested ones that
  // would otherwise keep landing half-power strikes every turn.
  const foePower = lane.foeBase * lane.foeMult;
  const playerPower = lane.playerBase * lane.playerMult;
  if (playerPower > foePower) {
    score += Math.min(playerPower - foePower, 14) * 0.45 * (0.3 + quality);
    if (foePower === 0) score += 2 * quality;
  }
  const fx = card.effect;
  if (fx.kind === 'thunder') score += fx.amount * 1.2;
  if (fx.kind === 'draw') score += fx.amount * 2;
  if (fx.kind === 'ink') score += 2.5;
  if (fx.kind === 'mend') score += Math.min(fx.amount, state.foe.maxLife - state.foe.life) * 0.5;
  if (fx.kind === 'paper') score += fx.amount * 1.5;
  if (fx.kind === 'shield' || fx.kind === 'crease') score += fx.amount;
  score -= card.cost * 0.35;
  score += (state.rng() - 0.5) * (1 - quality) * 9;
  return score;
}

// Plan the rival's next turn from its current hand and telegraph it.
// The plan is honest: after the clash the rival plays exactly these cards
// (unless ink blots one away first).
export function planIntent(state) {
  const budget = Math.min(PAPER_CAP, state.foe.maxPaper + 1);
  const sim = state.lanes.map((lane) => ({
    foeTop: topCard(lane.foe)?.shape ?? null,
    foeBase: stackBase(lane.foe), foeMult: lane.foe.mult,
    playerTop: topCard(lane.player)?.shape ?? null,
    playerBase: stackBase(lane.player), playerMult: lane.player.mult,
  }));
  const hand = [...state.foe.hand];
  const plan = [];
  let paper = budget;
  for (;;) {
    let best = null;
    hand.forEach((inst) => {
      const card = cardById(inst.id);
      if (card.cost > paper) return;
      for (let lane = 0; lane < 3; lane++) {
        const s = scorePlay(state, card, lane, sim, state.rival.quality);
        if (!best || s > best.score) best = { inst, card, lane, score: s };
      }
    });
    if (!best || best.score < 0.5) break;
    plan.push({ uid: best.inst.uid, id: best.card.id, lane: best.lane });
    paper -= best.card.cost;
    hand.splice(hand.indexOf(best.inst), 1);
    const lane = sim[best.lane];
    if (lane.foeTop && shapesFold(best.card.shape, lane.foeTop)) lane.foeMult = Math.min(3, lane.foeMult + 1);
    else lane.foeMult = 1;
    lane.foeTop = best.card.shape;
    lane.foeBase += best.card.power;
  }
  return plan;
}

// After the clash: the rival refills Paper, plays its telegraphed intent,
// draws, and the player's next turn begins with a fresh intent showing.
export function rivalTurnAndNext(state) {
  const events = [];
  state.foe.maxPaper = Math.min(PAPER_CAP, state.foe.maxPaper + 1);
  state.foe.paper = state.foe.maxPaper;
  for (const step of state.intent) {
    if (state.over) break;
    const idx = state.foe.hand.findIndex((inst) => inst.uid === step.uid);
    if (idx === -1) continue;
    events.push(playCard(state, 'foe', idx, step.lane));
  }
  state.intent = [];
  if (!state.over) {
    drawCards(state, state.foe, 1, state.rival.name);
    state.turn++;
    state.player.maxPaper = Math.min(PAPER_CAP, state.player.maxPaper + 1);
    state.player.paper = state.player.maxPaper;
    drawCards(state, state.player, 1, 'You');
    log(state, `— Turn ${state.turn}. Paper refills to ${state.player.paper}. —`, 'turn');
    state.intent = planIntent(state);
  }
  return events;
}
