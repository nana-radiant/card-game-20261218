// main.js — boot, screen flow (title / duel / draft / result / pause),
// input wiring (click-click and keyboard), background rain, and the
// deterministic ?shot=title|play|win|loss&seed=7 screenshot states.

import { RIVALS, cardById, makeInstance } from './cards.js';
import { createDuel, playCard, clashLanes, rivalTurnAndNext, log, LANE_NAMES } from './duel.js';
import { makeRng, loadCampaign, saveCampaign, freshCampaign, draftChoices } from './state.js';
import { cardHtml, laneHtml, orbsHtml, intentHtml, logHtml, starsHtml, shapeSvg, portraitSvg } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = params.has('seed') ? Number(params.get('seed')) || 7 : null;

const app = document.getElementById('app');
if (SHOT) document.body.classList.add('shot');

let campaign = SHOT
  ? { ...freshCampaign(), beaten: 1, started: true, wins: 1 }
  : loadCampaign();
setMuted(campaign.muted);

const ui = {
  screen: 'title', overlay: null, duel: null, rivalIndex: 0,
  selected: null, laneFocus: 0, flashLane: null, flashKind: 'play',
  busy: false, draft: [], draftPending: false, counted: false, shake: false,
};

// ---------------------------------------------------------------- screens

function titleHtml() {
  const ladder = RIVALS.map((rival, i) => {
    const state = i < campaign.beaten ? 'beaten' : i === campaign.beaten ? 'next' : 'locked';
    const label = { beaten: '✓ Beaten', next: 'Next duel', locked: '🔒 Locked' }[state];
    return `<div class="rival-card ${state === 'locked' ? 'locked' : ''}">
      <span class="rival-state state-${state}">${label}</span>
      ${portraitSvg(rival.portrait, rival.color, 84)}
      <h3>${rival.name}</h3>
      <div class="rival-title">${rival.title} · ${rival.life} life</div>
      <p class="rival-quote">“${rival.quote}”</p>
      <button class="btn ${state === 'next' ? '' : 'btn-indigo'}" data-action="rival" data-idx="${i}"
        ${state === 'locked' ? 'disabled' : ''}>${state === 'beaten' ? 'Rematch' : 'Duel'}</button>
    </div>`;
  }).join('');
  const continueLabel = campaign.beaten >= 3
    ? 'The paper sky is calm — rematch anyone'
    : campaign.started ? `Continue — face ${RIVALS[campaign.beaten].name}` : 'Begin the first duel';
  return `<div class="title-screen">
    <div class="title-crane">${shapeSvg('crane', 92)}</div>
    <h1 class="game-title">Paper Cranes <span class="amp">&amp;</span> Thunder</h1>
    <p class="game-tagline">An origami card duel beneath a paper sky.</p>
    <div class="fold-rule-strip">
      <span class="rule-chip"><b>FOLD</b> — stack the same shape to multiply a lane ×2, then ×3.</span>
      <span class="rule-chip"><b>UNFOLD</b> — counter-shapes strip a rival fold: crane &gt; frog &gt; boat &gt; kite &gt; crane.</span>
      <span class="rule-chip"><b>CLASH</b> — win a lane, deal the difference. Stars are wild.</span>
    </div>
    <div class="ladder">${ladder}</div>
    <div class="title-buttons">
      <button class="btn" data-action="continue">${continueLabel}</button>
      <button class="btn btn-indigo" data-action="howto">How to Play</button>
      <button class="btn btn-ghost" data-action="new-game">New Game</button>
      <button class="btn btn-ghost" data-action="mute">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'}</button>
    </div>
    <p class="title-foot">Deck of ${campaign.deck.length} cards · ${campaign.wins} wins · ${campaign.losses} losses · progress saved on this device</p>
  </div>`;
}

function duelHtml() {
  const s = ui.duel;
  const rival = s.rival;
  const intentByUid = new Map(s.intent.map((step) => [step.uid, step.lane]));
  const rivalHand = s.foe.hand.map((inst) =>
    cardHtml(inst, { small: true, intentLane: intentByUid.get(inst.uid) ?? null })).join('');
  const selectedCard = ui.selected !== null && s.player.hand[ui.selected]
    ? cardById(s.player.hand[ui.selected].id) : null;
  const lanes = [0, 1, 2].map((i) =>
    laneHtml(s, i, { selected: ui.selected, selectedCard, flashLane: ui.flashLane, flashKind: ui.flashKind })).join('');
  const playerHand = s.player.hand.map((inst, i) => {
    const card = cardById(inst.id);
    return cardHtml(inst, {
      selected: ui.selected === i,
      affordable: card.cost <= s.player.paper,
      attrs: `data-action="card" data-idx="${i}" role="button" aria-label="Play ${card.name}"`,
    }).replace(/<\/div>$/, `<span class="hand-key">${i + 1}</span></div>`);
  }).join('');
  const hint = ui.busy ? 'The winds clash…'
    : ui.selected !== null
      ? `${selectedCard.name} selected — click a glowing lane (Q/W/E).`
      : 'Click a card (or press 1–5), then click a lane. Space ends your turn.';
  return `<div class="duel-grid ${ui.shake ? 'shake' : ''}">
    <div class="main-col">
      <div class="topbar">
        <div class="duellist">${portraitSvg(rival.portrait, rival.color, 46)}
          <div class="who"><b>${rival.name}</b><small>${rival.title}</small></div>
          <div class="life-badge"><small>RIVAL LIFE</small>${Math.max(0, s.foe.life)}</div>
        </div>
        <div class="topbar-spacer"></div>
        <span class="turn-badge">Turn ${s.turn}</span>
        <span class="counts">Rival deck ${s.foe.deck.length} · discard ${s.foe.discard.length}</span>
        <button class="icon-btn" data-action="mute" title="Mute (M)">${isMuted() ? '🔇' : '🔊'}</button>
        <button class="icon-btn" data-action="pause" title="Pause (Esc)">⏸ Pause</button>
      </div>
      ${intentHtml(s)}
      <div class="rival-hand"><span class="hand-label">Rival hand</span>${rivalHand || '<span class="hint-text">empty hand</span>'}</div>
      <div class="lanes">${lanes}</div>
      <div class="player-bar">
        <div class="duellist">${shapeSvg('crane', 40)}
          <div class="who"><b>You, the Folder</b><small>deck ${s.player.deck.length} · discard ${s.player.discard.length}</small></div>
          <div class="life-badge"><small>YOUR LIFE</small>${Math.max(0, s.player.life)}</div>
        </div>
        <span>${orbsHtml(s.player.paper, s.player.maxPaper)}</span>
        <span class="hint-text">${hint}</span>
        <div class="topbar-spacer"></div>
        <button class="btn btn-gold" data-action="end-turn" ${ui.busy || s.over ? 'disabled' : ''}>End Turn ⛈</button>
      </div>
      <div class="player-hand">${playerHand || '<span class="hint-text">Your hand is empty — end the turn to draw.</span>'}</div>
    </div>
    <aside class="log-panel">
      <h3>📜 Duel Log</h3>
      ${logHtml(s)}
      <div class="fold-reminder">
        <b>Fold</b> same shape on your stack: ×2, then ×3.<br>
        <b>Unfold</b> with a counter-shape:<br>crane &gt; frog &gt; boat &gt; kite &gt; crane. ★ wild.<br>
        Keys: <kbd>1–5</kbd> card · <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> lane · <kbd>Space</kbd> end · <kbd>M</kbd> mute
      </div>
    </aside>
  </div>`;
}

function howtoHtml() {
  return `<div class="overlay"><div class="panel howto">
    <h2 style="text-align:center">How to Play</h2>
    <h3>The duel</h3>
    <p>You and the rival each hold a hand of folded paper creatures over three shared lanes — the
    Dawn, Cross and Storm Winds. <b>Paper</b> is your energy: it refills each turn and grows by 1
    (up to 8). Click a card in your hand, then click a lane to play it there. The rival's hand and
    its next plays (<b>intent</b>) are face-up: plan around them, or blot a telegraphed card away with Ink.</p>
    <h3>Folding — the heart of the game</h3>
    <p>Play a card onto your stack in a lane where the top card shares its <b>shape</b> and the stack
    <b>folds</b>: its whole power multiplies ×2, and a third same-shape fold makes a <b>Triple Crease</b> ×3.
    Lay a different shape across the crease and the fold breaks back to ×1. <b>Stars are wild</b> — they fold onto anything.</p>
    <h3>Unfolding</h3>
    <p class="cycle">Crane &gt; Frog &gt; Boat &gt; Kite &gt; Crane</p>
    <p>Play a <b>counter-shape</b> into a lane where the rival's top card is the shape it counters, and their
    stack <b>unfolds</b>, losing its multiplier before the clash.</p>
    <h3>The clash &amp; the campaign</h3>
    <p>End your turn and each lane clashes: the stronger side deals the difference to the other's life
    (shields absorb first; a wind carries at most 6, and an uncontested lane lands only half).
    After a contested clash the top card of each stack tears away to the discard, so folds must be
    re-earned. Then the rival plays its telegraphed intent. Reduce the rival to 0 life to win;
    beat all three of the Storm Court, drafting a new card into your deck after each victory.</p>
    <p style="text-align:center;margin-top:14px"><kbd>1–5</kbd> select card · <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> or arrows + <kbd>Enter</kbd> lane ·
    <kbd>Space</kbd> end turn · <kbd>M</kbd> mute · <kbd>Esc</kbd> pause</p>
    <div class="btn-row" style="margin-top:16px"><button class="btn" data-action="close-overlay">Back to the table</button></div>
  </div></div>`;
}

function resultHtml() {
  const s = ui.duel;
  const won = s.winner === 'player';
  const stats = s.stats;
  const accuracy = stats.laneClashes ? Math.round((stats.laneWins / stats.laneClashes) * 100) : 0;
  const stars = won ? (s.player.life >= 20 ? 3 : s.player.life >= 10 ? 2 : 1) : 0;
  const nextBtn = won && ui.draftPending
    ? '<button class="btn btn-gold" data-action="draft">Draft a card →</button>'
    : won && ui.rivalIndex < 2
      ? `<button class="btn btn-gold" data-action="next-rival">Next Rival: ${RIVALS[ui.rivalIndex + 1].name}</button>`
      : won ? '<button class="btn btn-gold" data-action="quit-title">Claim the calm sky</button>' : '';
  return `<div class="overlay"><div class="panel ${won ? 'result-win' : 'result-loss'}">
    <div>${shapeSvg(won ? 'crane' : 'boat', 72)}</div>
    <h2>${won ? 'Victory — the storm folds!' : 'Unfolded…'}</h2>
    <p class="result-sub">${won
      ? `${s.rival.name} bows over a table of perfect creases.`
      : `${s.rival.name} smooths your last crease flat. The paper remembers; try again.`}</p>
    ${starsHtml(stars)}
    <div class="stat-grid">
      <div class="stat-box"><b>${s.turn}</b><small>Turns</small></div>
      <div class="stat-box"><b>${stats.folds}</b><small>Folds made</small></div>
      <div class="stat-box"><b>${stats.damage}</b><small>Damage dealt</small></div>
      <div class="stat-box"><b>${accuracy}%</b><small>Lane wins ${stats.laneWins}/${stats.laneClashes}</small></div>
    </div>
    <div class="btn-row">${nextBtn}
      <button class="btn btn-indigo" data-action="rematch">Rematch</button>
      <button class="btn btn-ghost" style="color:var(--ink);border-color:rgba(29,42,68,.4)" data-action="quit-title">Title</button>
    </div>
  </div></div>`;
}

function draftHtml() {
  const cards = ui.draft.map((id) =>
    cardHtml(makeInstance(id), { attrs: `data-action="draft-card" data-id="${id}" role="button"` })).join('');
  return `<div class="overlay"><div class="panel">
    <h2>Draft a Card</h2>
    <p class="result-sub">The court offers three sheets. Choose one to fold into your deck of ${campaign.deck.length}.</p>
    <div class="draft-cards">${cards}</div>
    <p class="hint-text" style="color:#5a6478">It joins your deck for every duel to come.</p>
  </div></div>`;
}

function pauseHtml() {
  return `<div class="overlay"><div class="panel">
    <h2>Paused</h2>
    <p class="result-sub">The rain holds its breath over the lacquered table.</p>
    <div class="btn-row">
      <button class="btn" data-action="close-overlay">Resume</button>
      <button class="btn btn-indigo" data-action="howto">How to Play</button>
      <button class="btn btn-ghost" style="color:var(--ink);border-color:rgba(29,42,68,.4)" data-action="quit-title">Abandon duel</button>
    </div>
  </div></div>`;
}

function render() {
  let html = ui.screen === 'title' ? titleHtml() : duelHtml();
  if (ui.overlay === 'howto') html += howtoHtml();
  else if (ui.overlay === 'pause') html += pauseHtml();
  else if (ui.overlay === 'result') html += resultHtml();
  else if (ui.overlay === 'draft') html += draftHtml();
  app.innerHTML = html;
  const logBox = app.querySelector('.log-lines');
  if (logBox) logBox.scrollTop = logBox.scrollHeight;
  const focused = app.querySelector(`.lane[data-lane="${ui.laneFocus}"]`);
  if (focused && ui.selected !== null) focused.style.outline = '2px dashed rgba(232,200,119,.9)';
}

// ---------------------------------------------------------------- flow

function startDuel(rivalIndex) {
  ui.rivalIndex = rivalIndex;
  const seed = SEED !== null ? SEED + rivalIndex * 101 : (Date.now() % 2147483647);
  ui.duel = createDuel({ playerDeck: campaign.deck, rival: RIVALS[rivalIndex], rng: makeRng(seed) });
  ui.screen = 'duel'; ui.overlay = null; ui.selected = null;
  ui.busy = false; ui.counted = false; ui.draftPending = false; ui.flashLane = null;
  campaign.started = true; saveCampaign(campaign);
  sfx.rustle();
  render();
}

function finishDuel() {
  const s = ui.duel;
  if (!ui.counted && !SHOT) {
    ui.counted = true;
    if (s.winner === 'player') {
      campaign.wins++;
      if (ui.rivalIndex === campaign.beaten) {
        campaign.beaten = Math.min(3, campaign.beaten + 1);
        ui.draftPending = ui.rivalIndex < 2;
      }
    } else {
      campaign.losses++;
    }
    saveCampaign(campaign);
  } else if (SHOT) {
    ui.draftPending = s.winner === 'player' && ui.rivalIndex < 2;
  }
  if (s.winner === 'player') sfx.win(); else sfx.lose();
  ui.overlay = 'result';
  render();
}

function spawnFloater(text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  document.getElementById('floaters').appendChild(el);
  if (!SHOT) setTimeout(() => el.remove(), 1300);
}

function laneCenter(laneIndex) {
  const el = app.querySelector(`.lane[data-lane="${laneIndex}"]`);
  if (!el) return { x: innerWidth / 2, y: innerHeight / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function playSelected(laneIndex) {
  const s = ui.duel;
  if (!s || ui.busy || s.over || ui.selected === null) return;
  const card = cardById(s.player.hand[ui.selected].id);
  if (card.cost > s.player.paper) {
    const c = laneCenter(laneIndex);
    spawnFloater(`Need ${card.cost} Paper`, c.x, c.y);
    sfx.click();
    return;
  }
  const event = playCard(s, 'player', ui.selected, laneIndex);
  ui.selected = null;
  ui.flashLane = event.gustTo ?? laneIndex;
  ui.flashKind = event.folded ? 'fold' : event.unfolded ? 'unfold' : 'play';
  if (event.folded) { sfx.fold(); const c = laneCenter(laneIndex); spawnFloater(`×${s.lanes[laneIndex].player.mult} FOLD!`, c.x, c.y - 40, 'floater-gold'); }
  else if (event.unfolded) { sfx.unfold(); const c = laneCenter(laneIndex); spawnFloater('UNFOLDED!', c.x, c.y - 40, 'floater-gold'); }
  else sfx.rustle();
  if (event.effect === 'thunder') { sfx.thunder(); spawnFloater(`⚡ -${card.effect.amount}`, innerWidth / 2, 90); }
  if (event.effect === 'mend') sfx.mend();
  if (event.effect === 'draw') sfx.draw();
  render();
  if (s.over) setTimeout(finishDuel, SHOT ? 0 : 700);
}

function endTurn() {
  const s = ui.duel;
  if (!s || ui.busy || s.over) return;
  ui.busy = true; ui.selected = null; ui.flashLane = null;
  const results = clashLanes(s);
  render();
  let hurt = false;
  results.forEach((r) => {
    const c = laneCenter(r.lane);
    if (r.dealt > 0) spawnFloater(`-${r.dealt}`, c.x, c.y - 70);
    if (r.taken > 0) { spawnFloater(`-${r.taken}`, c.x, c.y + 70); hurt = true; }
  });
  if (results.some((r) => r.dealt || r.taken)) sfx.strike();
  if (hurt) { ui.shake = true; render(); setTimeout(() => { ui.shake = false; render(); }, 480); }
  setTimeout(() => {
    if (s.over) { ui.busy = false; finishDuel(); return; }
    const events = rivalTurnAndNext(s);
    ui.busy = false;
    if (events.length) sfx.rustle();
    if (events.some((e) => e.folded)) sfx.fold();
    if (events.some((e) => e.effect === 'thunder')) sfx.thunder();
    render();
    if (s.over) setTimeout(finishDuel, 700);
  }, SHOT ? 0 : 1050);
}

// ---------------------------------------------------------------- input

app.addEventListener('click', (ev) => {
  const target = ev.target.closest('[data-action]');
  if (!target || target.disabled) return;
  const action = target.dataset.action;
  if (action === 'card') {
    const idx = Number(target.dataset.idx);
    ui.selected = ui.selected === idx ? null : idx;
    sfx.click(); render();
  } else if (action === 'lane') {
    if (ui.selected !== null) playSelected(Number(target.dataset.lane));
  } else if (action === 'end-turn') endTurn();
  else if (action === 'rival') startDuel(Number(target.dataset.idx));
  else if (action === 'continue') startDuel(Math.min(2, campaign.beaten));
  else if (action === 'new-game') {
    campaign = { ...freshCampaign(), muted: campaign.muted };
    saveCampaign(campaign); ui.screen = 'title'; ui.overlay = null; render();
  } else if (action === 'howto') { ui.overlay = 'howto'; render(); }
  else if (action === 'pause') { if (ui.screen === 'duel') { ui.overlay = 'pause'; render(); } }
  else if (action === 'close-overlay') { ui.overlay = null; render(); }
  else if (action === 'mute') {
    setMuted(!isMuted()); campaign.muted = isMuted(); saveCampaign(campaign); render();
  } else if (action === 'quit-title') {
    ui.screen = 'title'; ui.overlay = null; ui.duel = null; render();
  } else if (action === 'rematch') startDuel(ui.rivalIndex);
  else if (action === 'next-rival') startDuel(Math.min(2, ui.rivalIndex + 1));
  else if (action === 'draft') {
    ui.draft = draftChoices(makeRng(SEED !== null ? SEED : Date.now() % 2147483647), campaign.beaten);
    ui.overlay = 'draft'; render();
  } else if (action === 'draft-card') {
    campaign.deck.push(target.dataset.id);
    saveCampaign(campaign);
    ui.draftPending = false;
    sfx.fold();
    startDuel(Math.min(2, ui.rivalIndex + 1));
  }
});

document.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); campaign.muted = isMuted(); saveCampaign(campaign); render(); return; }
  if (key === 'escape') {
    if (ui.overlay) { ui.overlay = null; render(); }
    else if (ui.screen === 'duel') { ui.overlay = 'pause'; render(); }
    return;
  }
  if (ui.screen !== 'duel' || ui.overlay || !ui.duel) return;
  if (key >= '1' && key <= '7') {
    const idx = Number(key) - 1;
    if (idx < ui.duel.player.hand.length) { ui.selected = ui.selected === idx ? null : idx; render(); }
  } else if (key === 'q' || key === 'w' || key === 'e') {
    playSelected('qwe'.indexOf(key));
  } else if (key === ' ') {
    ev.preventDefault(); endTurn();
  } else if (key === 'p') { ui.overlay = 'pause'; render(); }
  else if (key === 'arrowleft' || key === 'arrowright') {
    ev.preventDefault();
    const n = ui.duel.player.hand.length;
    if (!n) return;
    const cur = ui.selected ?? (key === 'arrowright' ? -1 : 0);
    ui.selected = (cur + (key === 'arrowright' ? 1 : -1) + n) % n;
    render();
  } else if (key === 'arrowup' || key === 'arrowdown') {
    ev.preventDefault();
    ui.laneFocus = (ui.laneFocus + (key === 'arrowdown' ? 1 : 2)) % 3;
    render();
  } else if (key === 'enter') {
    playSelected(ui.laneFocus);
  }
});

// ---------------------------------------------------------------- background
// Storm moon, rain streaks and drifting paper scraps on a canvas. Rain
// thickens as your life falls.
const bg = document.getElementById('bg');
const bgCtx = bg.getContext('2d');
let scraps = [];
function sizeBg() {
  bg.width = innerWidth; bg.height = innerHeight;
  const rng = makeRng(SEED ?? 42);
  scraps = Array.from({ length: 26 }, () => ({
    x: rng() * bg.width, y: rng() * bg.height, s: 4 + rng() * 9,
    r: rng() * Math.PI, vr: (rng() - 0.5) * 0.02, vx: 0.2 + rng() * 0.7, vy: 0.15 + rng() * 0.5,
  }));
}
function drawBg(t) {
  const w = bg.width; const h = bg.height;
  bgCtx.clearRect(0, 0, w, h);
  // storm moon
  const mx = w * 0.86; const my = h * 0.16; const mr = 74;
  const glow = bgCtx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.2);
  glow.addColorStop(0, 'rgba(232,200,119,0.35)');
  glow.addColorStop(1, 'rgba(232,200,119,0)');
  bgCtx.fillStyle = glow;
  bgCtx.fillRect(mx - mr * 3.2, my - mr * 3.2, mr * 6.4, mr * 6.4);
  bgCtx.beginPath(); bgCtx.arc(mx, my, mr, 0, Math.PI * 2);
  bgCtx.fillStyle = '#e9d9a8'; bgCtx.fill();
  bgCtx.beginPath(); bgCtx.arc(mx - mr * 0.42, my - mr * 0.18, mr * 0.86, 0, Math.PI * 2);
  bgCtx.fillStyle = 'rgba(34,53,90,0.92)'; bgCtx.fill();
  // rain
  const lifeFrac = ui.duel ? Math.max(0, ui.duel.player.life) / ui.duel.player.maxLife : 0.75;
  const drops = Math.round(40 + (1 - lifeFrac) * 170);
  const rng = makeRng(99);
  bgCtx.strokeStyle = 'rgba(201,210,228,0.4)';
  bgCtx.lineWidth = 1.1;
  bgCtx.beginPath();
  for (let i = 0; i < drops; i++) {
    const x = ((rng() * (w + 200) + t * 0.22) % (w + 200)) - 100;
    const y = (rng() * (h + 120) + t * (0.55 + rng() * 0.4)) % (h + 120) - 60;
    bgCtx.moveTo(x, y); bgCtx.lineTo(x - 5, y + 17);
  }
  bgCtx.stroke();
  // paper scraps
  scraps.forEach((p) => {
    p.x += p.vx; p.y += p.vy + Math.sin(t * 0.001 + p.r) * 0.3; p.r += p.vr;
    if (p.x > w + 20) p.x = -20;
    if (p.y > h + 20) p.y = -20;
    bgCtx.save();
    bgCtx.translate(p.x, p.y); bgCtx.rotate(p.r);
    bgCtx.fillStyle = 'rgba(244,236,216,0.5)';
    bgCtx.beginPath();
    bgCtx.moveTo(-p.s, p.s * 0.6); bgCtx.lineTo(0, -p.s); bgCtx.lineTo(p.s, p.s * 0.6); bgCtx.lineTo(0, p.s * 0.2);
    bgCtx.closePath(); bgCtx.fill();
    bgCtx.restore();
  });
}
sizeBg();
addEventListener('resize', () => { sizeBg(); if (SHOT) drawBg(4000); });
if (SHOT) drawBg(4000);
else {
  const loop = (t) => { drawBg(t); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- shot states
// Deterministic rich mid-duel for screenshots: both hands readable, all
// three lanes occupied, folded stacks with creases, intent showing.
function buildShotDuel(kind) {
  const rivalIndex = 1;
  const s = createDuel({ playerDeck: campaign.deck, rival: RIVALS[rivalIndex], rng: makeRng(SEED ?? 7) });
  const inst = (id) => makeInstance(id);
  s.turn = 6;
  s.player.life = 21; s.foe.life = 17;
  s.player.paper = 5; s.player.maxPaper = 7;
  s.foe.paper = 0; s.foe.maxPaper = 6;
  s.player.deck = s.player.deck.slice(0, 11);
  s.foe.deck = s.foe.deck.slice(0, 9);
  s.player.discard = ['dawn-crane', 'pond-frog', 'sparrow-kite', 'drift-boat'].map(inst);
  s.foe.discard = ['river-boat', 'rain-frog', 'tailwind-kite', 'paper-boat', 'puddle-frog'].map(inst);
  s.player.hand = ['vermilion-crane', 'moon-frog', 'gold-kite', 'wishing-star', 'hawk-kite'].map(inst);
  s.foe.hand = ['ink-boat', 'storm-crane', 'jade-frog', 'tailwind-kite', 'lantern-boat'].map(inst);
  s.lanes[0].player = { cards: ['paper-crane', 'dawn-crane'].map(inst), mult: 2, bonus: 0 };
  s.lanes[0].foe = { cards: ['rain-frog'].map(inst), mult: 1, bonus: 0 };
  s.lanes[1].player = { cards: ['river-boat'].map(inst), mult: 1, bonus: 0 };
  s.lanes[1].foe = { cards: ['sparrow-kite', 'crosswind-kite'].map(inst), mult: 2, bonus: 0 };
  s.lanes[2].player = { cards: ['crease-star', 'pond-frog'].map(inst), mult: 2, bonus: 3 };
  s.lanes[2].foe = { cards: ['vermilion-crane'].map(inst), mult: 1, bonus: 0 };
  s.lanes[2].shield.player = 3;
  s.intent = [
    { uid: s.foe.hand[0].uid, id: 'ink-boat', lane: 0 },
    { uid: s.foe.hand[3].uid, id: 'tailwind-kite', lane: 2 },
  ];
  s.log = [];
  log(s, 'You folded Dawn Crane upon Paper Crane — Dawn Wind ×2!', 'fold');
  log(s, 'The Ink Widow folded Crosswind Kite upon Sparrow Kite — Cross Wind ×2.', 'fold');
  log(s, 'Crease Star presses a deeper crease: +3 power in Storm Wind.', 'fold');
  log(s, 'Dawn Wind: your 10 beats 3 — 7 damage.', 'clash-win');
  log(s, 'Cross Wind: rival 12 beats your 4 — you take 8.', 'clash-lose');
  log(s, 'Thunder! Vermilion Crane struck for 2.', 'thunder');
  log(s, 'Jade Frog shields Storm Wind for 3.', 'shield');
  log(s, 'Ink! Tailwind Kite was blotted from the rival hand.', 'ink');
  log(s, '— Turn 6. Paper refills to 5. —', 'turn');
  s.stats = { folds: 4, damage: 19, laneWins: 7, laneClashes: 11, cardsPlayed: 13 };
  ui.duel = s; ui.rivalIndex = rivalIndex; ui.screen = 'duel';
  ui.selected = 0; ui.laneFocus = 0;
  if (kind === 'win' || kind === 'loss') {
    s.turn = 8; s.over = true;
    s.stats = { folds: 5, damage: 34, laneWins: 11, laneClashes: 16, cardsPlayed: 19 };
    if (kind === 'win') { s.winner = 'player'; s.foe.life = 0; s.player.life = 18; }
    else { s.winner = 'foe'; s.player.life = 0; s.foe.life = 14; s.stats.damage = 18; s.stats.laneWins = 6; }
    ui.selected = null;
    ui.draftPending = kind === 'win';
    ui.overlay = 'result';
  }
}

if (SHOT === 'title') { ui.screen = 'title'; render(); }
else if (SHOT === 'play' || SHOT === 'win' || SHOT === 'loss') { buildShotDuel(SHOT); render(); }
else render();

if (SHOT === 'play') {
  const c = laneCenter(0);
  spawnFloater('×2 FOLD!', c.x - 52, c.y + 62, 'floater-gold');
}
