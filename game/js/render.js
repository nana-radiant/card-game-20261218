// render.js — all drawing: origami SVG silhouettes, cards, lanes, hands,
// portraits, paper orbs, intent banner and the duel log. Pure string
// templates; main.js wires the clicks.

import { SHAPES, cardById } from './cards.js';
import { stackPower, topCard, LANE_NAMES } from './duel.js';

// Origami silhouettes as faceted polygons (viewBox 0 0 100 100).
const SHAPE_PATHS = {
  crane: [
    ['M50 88 L38 52 L8 30 L44 44 L50 20 L56 44 L92 30 L62 52 Z', 1],
    ['M50 88 L44 44 L50 20 L56 44 Z', 0.55],
    ['M50 20 L58 6 L64 10 L55 24 Z', 0.8],
  ],
  frog: [
    ['M18 78 L30 46 L42 58 L50 40 L58 58 L70 46 L82 78 L64 88 L36 88 Z', 1],
    ['M30 46 L42 58 L36 88 L18 78 Z', 0.55],
    ['M70 46 L58 58 L64 88 L82 78 Z', 0.7],
    ['M38 44 a6 6 0 1 0 0.1 0 M62 44 a6 6 0 1 0 0.1 0', 0.9],
  ],
  boat: [
    ['M50 14 L50 56 L78 56 Z', 0.85],
    ['M50 26 L50 56 L28 56 Z', 0.6],
    ['M12 62 L88 62 L72 86 L28 86 Z', 1],
    ['M12 62 L50 74 L88 62 L72 86 L28 86 Z', 0.5],
  ],
  kite: [
    ['M50 6 L82 40 L50 78 L18 40 Z', 1],
    ['M50 6 L82 40 L50 40 Z', 0.55],
    ['M50 40 L18 40 L50 78 Z', 0.7],
    ['M50 78 q-8 10 2 16 M46 88 l10 -4 M48 96 l10 -4', 0.9],
  ],
  star: [
    ['M50 4 L61 38 L97 38 L68 59 L79 94 L50 72 L21 94 L32 59 L3 38 L39 38 Z', 1],
    ['M50 4 L61 38 L50 72 L39 38 Z', 0.55],
    ['M50 72 L79 94 L68 59 Z', 0.7],
  ],
};

export function shapeSvg(shape, size = 54) {
  const meta = SHAPES[shape];
  const polys = SHAPE_PATHS[shape].map(([d, opacity]) =>
    `<path d="${d}" fill="${meta.color}" fill-opacity="${opacity}" stroke="#1d2a44" stroke-opacity="0.25" stroke-width="1.4" stroke-linejoin="round"/>`).join('');
  return `<svg class="shape-svg" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${polys}</svg>`;
}

// Rival portraits: paper-cut silhouettes with a signature prop each.
export function portraitSvg(kind, color, size = 64) {
  const props = {
    runner: `<path d="M78 8 L94 26 L78 48 L62 26 Z" fill="${color}"/><path d="M78 48 q-6 14 4 22" stroke="${color}" fill="none" stroke-width="2.5"/>`,
    widow: `<path d="M20 84 L44 58 L84 58 L96 84 Z" fill="${color}"/><path d="M58 58 L58 26 L80 58 Z" fill="${color}" fill-opacity="0.65"/>`,
    keeper: `<circle cx="80" cy="24" r="15" fill="#e8c877"/><path d="M66 24 a14 14 0 1 0 20 12 a17 17 0 1 1 -20 -12Z" fill="#1d2a44"/>`,
  };
  return `<svg class="portrait-svg" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="47" fill="#f4ecd8"/>
    <circle cx="50" cy="50" r="47" fill="none" stroke="${color}" stroke-width="3"/>
    ${props[kind] || ''}
    <path d="M50 96 L26 96 Q28 70 50 68 Q72 70 74 96 Z" fill="#1d2a44"/>
    <circle cx="50" cy="48" r="17" fill="#e9d9bd"/>
    <path d="M31 46 Q34 24 50 23 Q66 24 69 46 L60 36 L50 42 L40 36 Z" fill="#1d2a44"/>
    <circle cx="44" cy="50" r="2.2" fill="#1d2a44"/><circle cx="56" cy="50" r="2.2" fill="#1d2a44"/>
    <path d="M45 60 Q50 63 55 60" stroke="#c73e2c" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  </svg>`;
}

const RARITY_GEM = { common: '#8a9a7b', rare: '#2e4a7a', epic: '#b8862b' };

// A full hand card. opts: {selected, affordable, intentLane, small, draft}
export function cardHtml(inst, opts = {}) {
  const card = cardById(inst.id ?? inst);
  const meta = SHAPES[card.shape];
  const cls = ['card', `rarity-${card.rarity}`];
  if (opts.small) cls.push('card-small');
  if (opts.selected) cls.push('selected');
  if (opts.affordable === false) cls.push('unaffordable');
  if (opts.intentLane !== undefined && opts.intentLane !== null) cls.push('intent-card');
  const intent = opts.intentLane !== undefined && opts.intentLane !== null
    ? `<div class="intent-flag">→ ${LANE_NAMES[opts.intentLane]}</div>` : '';
  return `<div class="${cls.join(' ')}" ${opts.attrs || ''} style="--shape:${meta.color};--soft:${meta.soft}"
      title="${card.name} — ${card.text}">
    <div class="card-fold-lines"></div>
    <div class="card-cost" title="Paper cost">${card.cost}</div>
    <div class="card-power" title="Power">${card.power}</div>
    <div class="card-art">${shapeSvg(card.shape, opts.small ? 34 : 58)}</div>
    <div class="card-name">${card.name}</div>
    <div class="card-shape"><span class="gem" style="background:${RARITY_GEM[card.rarity]}"></span>${meta.label} · ${card.rarity}</div>
    <div class="card-text">${card.text}</div>
    ${intent}
  </div>`;
}

// A stack of cards fanned in a lane, with crease lines + multiplier badge
// when folded. Clicking the lane area plays the selected card there.
export function stackHtml(stack, side, laneIndex, shield) {
  const power = stackPower(stack);
  const cards = stack.cards.map((inst, i) => {
    const card = cardById(inst.id);
    const meta = SHAPES[card.shape];
    const rot = (i - (stack.cards.length - 1) / 2) * 4;
    return `<div class="mini-card" style="--shape:${meta.color};--soft:${meta.soft};transform:rotate(${rot}deg);z-index:${i}"
        title="${card.name} (${meta.label}, power ${card.power})">
      <span class="mini-cost">${card.cost}</span>
      ${shapeSvg(card.shape, 30)}
      <span class="mini-name">${card.name}</span>
      <span class="mini-power">${card.power}</span>
    </div>`;
  }).join('');
  const creases = stack.mult > 1 ? '<div class="crease-lines"></div>' : '';
  const badge = stack.mult > 1
    ? `<div class="mult-badge" title="Folded stack: power multiplied">×${stack.mult}${stack.mult === 3 ? ' Triple Crease' : ''}</div>` : '';
  const shieldBadge = shield > 0 ? `<div class="shield-badge" title="Shield absorbs clash damage">🛡 ${shield}</div>` : '';
  const empty = stack.cards.length === 0 ? '<div class="stack-empty">empty paper</div>' : '';
  return `<div class="stack stack-${side}" data-lane="${laneIndex}">
    <div class="stack-cards">${cards}${empty}${creases}</div>
    <div class="stack-meta"><span class="stack-power ${power > 0 ? 'has-power' : ''}">${power}</span>${badge}${shieldBadge}</div>
  </div>`;
}

export function laneHtml(state, laneIndex, ui) {
  const lane = state.lanes[laneIndex];
  const foePower = stackPower(lane.foe);
  const playerPower = stackPower(lane.player);
  const verdict = playerPower > foePower ? 'winning' : playerPower < foePower ? 'losing' : 'tied';
  const glow = ui.selected !== null && ui.selected !== undefined ? 'lane-legal' : '';
  const flash = ui.flashLane === laneIndex ? ` lane-flash-${ui.flashKind || 'play'}` : '';
  const top = topCard(lane.player);
  const hint = ui.selectedCard && top
    ? (ui.selectedCard.shape === top.shape || ui.selectedCard.shape === 'star' || top.shape === 'star'
      ? '<div class="lane-hint fold-hint">FOLD ×' + Math.min(3, lane.player.mult + 1) + '</div>' : '')
    : '';
  return `<section class="lane ${glow}${flash}" data-action="lane" data-lane="${laneIndex}" aria-label="${lane.name}">
    <header class="lane-head"><span class="lane-key">${'QWE'[laneIndex]}</span>${lane.name}
      <span class="lane-verdict ${verdict}">${playerPower} — ${foePower}</span></header>
    ${stackHtml(lane.foe, 'foe', laneIndex, lane.shield.foe)}
    <div class="lane-vs"><span></span><em>clash</em><span></span></div>
    ${stackHtml(lane.player, 'player', laneIndex, lane.shield.player)}
    ${hint}
  </section>`;
}

export function orbsHtml(paper, maxPaper) {
  let orbs = '';
  for (let i = 0; i < Math.max(maxPaper, paper); i++) {
    orbs += `<span class="orb ${i < paper ? 'orb-full' : 'orb-empty'}"></span>`;
  }
  return `<span class="orbs" title="Paper ${paper} of ${maxPaper}">${orbs}</span><span class="orb-label">${paper}/${maxPaper} Paper</span>`;
}

export function intentHtml(state) {
  if (!state.intent.length) {
    return '<div class="intent-banner intent-none">Rival intent: <strong>holds back</strong> — no plays telegraphed.</div>';
  }
  const parts = state.intent.map((step) => {
    const card = cardById(step.id);
    return `<span class="intent-step"><b style="color:${SHAPES[card.shape].color}">${card.name}</b> (${card.power}) → ${LANE_NAMES[step.lane]}</span>`;
  }).join('<span class="intent-arrow">then</span>');
  return `<div class="intent-banner"><span class="intent-label">⚠ Rival intent</span> ${parts}</div>`;
}

export function logHtml(state) {
  const lines = state.log.slice(-14).map((entry) =>
    `<div class="log-line log-${entry.kind || 'plain'}">${entry.text}</div>`).join('');
  return `<div class="log-lines">${lines}</div>`;
}

export function starsHtml(count) {
  return `<div class="stars">${[1, 2, 3].map((i) =>
    `<span class="star ${i <= count ? 'star-on' : ''}">★</span>`).join('')}</div>`;
}
