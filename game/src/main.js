// main.js — Embercourt's conductor: screens, turns, the clash sequence,
// keyboard/mouse/touch input, and the record kept in localStorage.

import { foeTurn } from './ai.js';
import { isMuted, setMuted, sfx, startPad } from './audio.js';
import { boonDraftHTML, endHTML, helpHTML, tableHTML, titleHTML } from './render.js';
import { applyBoon, draftBoons, wardenDraft } from './boons.js';
import { refreshWardenIntent } from './intent.js';
import { stageShot } from './shots.js';
import { newMatch, passTurn, playCard, resolveClash } from './state.js';

const app = document.getElementById('app');

// Drifting embers over the felt — pure CSS animation, seeded once.
for (let i = 0; i < 26; i++) {
  const ember = document.createElement('div');
  ember.className = 'ember';
  const size = 4 + Math.random() * 9;
  ember.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;` +
    `--sway:${(Math.random() * 90 - 45).toFixed(0)}px;` +
    `animation-duration:${(7 + Math.random() * 9).toFixed(1)}s;animation-delay:${(-Math.random() * 14).toFixed(1)}s`;
  document.body.appendChild(ember);
}
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('embercourt.' + key); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem('embercourt.' + key, JSON.stringify(value)); } catch { /* private mode */ } },
};

const ui = {
  screen: 'title',
  difficulty: store.get('difficulty', 'adept'),
  record: store.get('record', { played: 0, won: 0, lost: 0, drawn: 0 }),
  selectedId: null, busy: false, hint: '', toast: null,
  lastPlayedId: null, shatteringId: null, hurtWho: null, clash: null,
  muted: store.get('muted', false), helpFrom: 'title', boonChoices: [],
};
setMuted(ui.muted);
let state = null;
let toastTimer = 0;

function render() {
  if (ui.screen === 'title') app.innerHTML = titleHTML(ui);
  else if (ui.screen === 'help') app.innerHTML = helpHTML();
  else if (ui.screen === 'end') app.innerHTML = tableHTML(state, ui) + endHTML(state, ui);
  else if (ui.screen === 'boon') app.innerHTML = tableHTML(state, ui) + boonDraftHTML(state, ui);
  else app.innerHTML = tableHTML(state, ui);
}

function toast(title, sub = '', ms = 1500) {
  ui.toast = { title, sub };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = null; if (ui.screen === 'table') render(); }, ms);
}

function startMatch() {
  state = newMatch((Math.random() * 2 ** 31) | 0, ui.difficulty);
  ui.screen = 'table'; ui.selectedId = null; ui.busy = false; ui.clash = null;
  ui.hint = 'Your move — read the Warden intent, pick a card, then a gate.';
  refreshWardenIntent(state);
  startPad(); sfx.deal();
  render();
}

function announce(events) {
  for (const e of events) {
    if (e.type === 'court') {
      toast('♛ Court strikes', e.text, 1600);
      if (e.suit === 'gale' && e.shattered) { ui.shatteringId = e.shattered.id; sfx.shatter(); }
      else if (e.suit === 'grove') sfx.heal();
      else sfx.court(e.suit);
    }
    if (e.type === 'play') ui.lastPlayedId = e.card.id;
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function runClash() {
  ui.busy = true; ui.hint = 'Both pass — the gates clash!';
  render();
  await wait(650);
  const results = resolveClash(state);
  ui.clash = results;
  sfx.clash();
  const hurt = results.filter((r) => r.winner);
  if (hurt.some((r) => r.winner === 'foe')) { ui.hurtWho = 'you'; sfx.hurt(); }
  if (hurt.some((r) => r.winner === 'you')) ui.hurtWho = 'foe';
  const summary = results.map((r) =>
    `${['Ember', 'Tide', 'Grove'][r.lane]} ${r.youPower}–${r.foePower}`).join(' · ');
  toast('⚔ The gates clash', summary, 1900);
  render();
  await wait(1950);
  ui.clash = null; ui.hurtWho = null; ui.lastPlayedId = null; ui.shatteringId = null;
  if (state.phase === 'over') return finishMatch();
  // Momentum draft: you pick 1 of 3 boons, the Warden takes its own.
  ui.boonChoices = draftBoons(state, 'you');
  ui.screen = 'boon';
  ui.busy = false;
  sfx.court('grove');
  render();
}

async function chooseBoon(id) {
  const boon = applyBoon(state, 'you', id);
  const foeBoon = wardenDraft(state);
  ui.screen = 'table';
  refreshWardenIntent(state);
  toast(`⚑ ${boon.name}`, foeBoon ? `The Warden takes ${foeBoon.name}` : '', 1700);
  ui.hint = state.turn === 'you'
    ? `Round ${state.round} — you open. Counter the intent, or strike elsewhere.`
    : `Round ${state.round} — the Warden opens.`;
  sfx.deal();
  render();
  if (state.turn === 'foe') await foeMove();
}

async function foeMove() {
  ui.busy = true;
  ui.hint = 'The Warden considers the gates…';
  render();
  await wait(620 + Math.random() * 420);
  const { events, clash } = foeTurn(state);
  const played = events.find((e) => e.type === 'play');
  if (played) { sfx.foePlay(); ui.hint = 'The Warden plays. Your move.'; }
  else { sfx.pass(); ui.hint = 'The Warden passes. Play on, or pass to clash.'; }
  announce(events);
  ui.busy = false;
  if (!clash && state.phase === 'play') refreshWardenIntent(state);
  render();
  if (state.phase === 'over') return finishMatch();
  if (clash) await runClash();
}

function finishMatch() {
  ui.busy = false; ui.screen = 'end';
  ui.record.played++;
  if (state.winner === 'you') { ui.record.won++; sfx.win(); }
  else if (state.winner === 'foe') { ui.record.lost++; sfx.lose(); }
  else ui.record.drawn++;
  store.set('record', ui.record);
  render();
}

async function humanPlay(cardId, lane) {
  if (ui.busy || state.turn !== 'you' || state.phase !== 'play') return;
  const events = playCard(state, 'you', cardId, lane);
  if (!events) return;
  ui.selectedId = null;
  sfx.play();
  announce(events);
  ui.hint = 'The Warden considers the gates…';
  render();
  if (state.phase === 'over') return finishMatch();
  await foeMove();
}

async function humanPass() {
  if (ui.busy || state.turn !== 'you' || state.phase !== 'play') return;
  ui.selectedId = null;
  sfx.pass();
  const clash = passTurn(state, 'you');
  ui.hint = clash ? 'Both pass — the gates clash!' : 'You pass. The Warden may play on…';
  render();
  if (clash) await runClash();
  else await foeMove();
}

function selectCard(cardId) {
  if (ui.busy || !state || state.turn !== 'you') return;
  ui.selectedId = ui.selectedId === cardId ? null : cardId;
  if (ui.selectedId != null) {
    sfx.select();
    const card = state.you.hand.find((c) => c.id === cardId);
    ui.hint = `${card.suit[0].toUpperCase() + card.suit.slice(1)} ${card.rank} chosen — now pick a glowing gate (Q W E).`;
  } else ui.hint = 'Your move — pick a card, then a gate.';
  render();
}

app.addEventListener('click', (event) => {
  const actionEl = event.target.closest('[data-action]');
  if (actionEl) {
    const action = actionEl.dataset.action;
    sfx.click();
    if (action === 'start') startMatch();
    else if (action === 'title') { ui.screen = 'title'; render(); }
    else if (action === 'restart') startMatch();
    else if (action === 'help') { ui.helpFrom = ui.screen; ui.screen = 'help'; render(); }
    else if (action === 'close-help') { ui.screen = ui.helpFrom === 'help' ? 'title' : ui.helpFrom; render(); }
    else if (action === 'difficulty') {
      ui.difficulty = actionEl.dataset.diff;
      store.set('difficulty', ui.difficulty);
      render();
    } else if (action === 'mute') {
      ui.muted = !ui.muted; setMuted(ui.muted); store.set('muted', ui.muted); render();
    } else if (action === 'pass') humanPass();
    else if (action === 'boon' && ui.screen === 'boon') chooseBoon(actionEl.dataset.boon);
    return;
  }
  if (ui.screen !== 'table') return;
  const laneEl = event.target.closest('[data-lane]');
  const cardEl = event.target.closest('.hand .card');
  if (cardEl) selectCard(Number(cardEl.dataset.card));
  else if (laneEl && ui.selectedId != null) humanPlay(ui.selectedId, Number(laneEl.dataset.lane));
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { ui.muted = !ui.muted; setMuted(ui.muted); store.set('muted', ui.muted); render(); return; }
  if (key === 'h') {
    if (ui.screen === 'help') { ui.screen = ui.helpFrom; } else { ui.helpFrom = ui.screen; ui.screen = 'help'; }
    render(); return;
  }
  if (ui.screen === 'boon' && key >= '1' && key <= '3') {
    const pick = ui.boonChoices[Number(key) - 1];
    if (pick) chooseBoon(pick.id);
    return;
  }
  if (ui.screen === 'title' && (key === 'enter' || key === ' ')) { startMatch(); return; }
  if (ui.screen === 'end' && key === 'enter') { startMatch(); return; }
  if (ui.screen !== 'table' || !state) return;
  if (key >= '1' && key <= '8') {
    const card = state.you.hand[Number(key) - 1];
    if (card) selectCard(card.id);
  } else if ('qwe'.includes(key) && ui.selectedId != null) {
    humanPlay(ui.selectedId, 'qwe'.indexOf(key));
  } else if (key === ' ') { event.preventDefault(); humanPass(); }
  else if (key === 'escape') { ui.selectedId = null; render(); }
});

// Screenshot staging (?shot=table|title|win|lose&seed=N) or a fresh title.
const params = new URLSearchParams(location.search);
if (params.has('shot')) {
  const staged = stageShot(params.get('shot'), Number(params.get('seed') || 1));
  state = staged.state;
  ui.screen = staged.screen;
  ui.hint = staged.hint || '';
  if (staged.screen === 'table') {
    const pick = state.you.hand.find((c) => c.rank >= 6) || state.you.hand[0];
    if (pick) ui.selectedId = pick.id;
  }
  render();
} else {
  render();
}
