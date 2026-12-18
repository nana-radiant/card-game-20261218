// state.js — seeded RNG, campaign progress, draft choices, localStorage.

import { CARD_POOL, STARTER_DECK } from './cards.js';

// mulberry32: tiny deterministic RNG so ?seed= makes shuffles and AI repeatable.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAVE_KEY = 'paper-cranes-thunder-v1';

export function freshCampaign() {
  return { beaten: 0, deck: [...STARTER_DECK], wins: 0, losses: 0, muted: false, started: false };
}

export function loadCampaign() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshCampaign();
    const data = JSON.parse(raw);
    const base = freshCampaign();
    return {
      beaten: Math.min(3, Math.max(0, data.beaten | 0)),
      deck: Array.isArray(data.deck) && data.deck.length >= 15 ? data.deck : base.deck,
      wins: data.wins | 0, losses: data.losses | 0,
      muted: !!data.muted, started: !!data.started,
    };
  } catch {
    return freshCampaign();
  }
}

export function saveCampaign(campaign) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(campaign)); } catch { /* private mode */ }
}

// After a win, offer 3 cards to draft one into the deck. Later rivals offer
// richer paper: the epic share grows with progress.
export function draftChoices(rng, beaten) {
  const epicChance = 0.18 + beaten * 0.14;
  const picked = new Set();
  const choices = [];
  let guard = 0;
  while (choices.length < 3 && guard++ < 200) {
    const roll = rng();
    const rarity = roll < epicChance ? 'epic' : roll < 0.75 ? 'rare' : 'common';
    const pool = CARD_POOL.filter((c) => c.rarity === rarity && !picked.has(c.id));
    if (!pool.length) continue;
    const card = pool[Math.floor(rng() * pool.length)];
    picked.add(card.id);
    choices.push(card.id);
  }
  return choices;
}
