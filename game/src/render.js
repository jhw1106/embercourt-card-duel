// render.js — draws the whole table from match state: foe hand backs, the
// three gates with live power totals, your fanned hand, and the title,
// help and end screens. Pure string building; main.js wires the events.

import { COURT_TEXT, LANES, SUITS } from './cards.js';
import { lanePower } from './state.js';
import { comboFor } from './combos.js';
import { boonById } from './boons.js';
import { intentText } from './intent.js';

export const DIFFICULTIES = [
  { id: 'novice', name: 'Novice', desc: 'A friendly Warden, still learning the gates' },
  { id: 'adept',  name: 'Adept',  desc: 'Weighs every lane and every card spent' },
  { id: 'warden', name: 'Warden', desc: 'Reads your reply before it commits' },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cardHTML(card, opts = {}) {
  const suit = SUITS[card.suit];
  const court = card.rank === 9;
  const classes = ['card', court ? 'court' : '', opts.cls || ''].join(' ');
  const style = `--c:${suit.color};--deep:${suit.deep};${opts.style || ''}`;
  const ability = court ? `<div class="ability">${esc(COURT_TEXT[card.suit].split('— ')[1])}</div>` : '';
  const bonus = opts.bonus ? `<div class="beater">+${opts.bonus}</div>` : '';
  const key = opts.key ? `<div class="key">${opts.key}</div>` : '';
  return `<div class="${classes}" style="${style}" data-card="${card.id}" title="${esc(suit.name)} ${card.rank}${court ? ' — ' + esc(COURT_TEXT[card.suit]) : ''}">
    <div class="rank">${card.rank}<small>${suit.glyph}</small></div>
    ${court ? '<div class="crown">♛</div>' : ''}
    <div class="glyph">${suit.glyph}</div>
    ${ability}${bonus}${key}
    <div class="suitname">${suit.name}</div>
  </div>`;
}

// Bonus a card earns where it stands: home lane +1, beating suit +2.
function cardBonus(state, laneIndex, who, card) {
  let bonus = 0;
  if (card.suit === LANES[laneIndex].suit) bonus += 1;
  const rival = state.lanes[laneIndex][who === 'you' ? 'foe' : 'you'];
  const totals = {};
  for (const c of rival) totals[c.suit] = (totals[c.suit] || 0) + c.rank;
  let dom = null, top = 0, tied = false;
  for (const [s, t] of Object.entries(totals)) {
    if (t > top) { dom = s; top = t; tied = false; }
    else if (t === top) tied = true;
  }
  if (!tied && dom && SUITS[card.suit].beats === dom) bonus += 2;
  return bonus;
}

function laneHTML(state, laneIndex, ui) {
  const lane = state.lanes[laneIndex];
  const youPow = lanePower(state, laneIndex, 'you');
  const foePow = lanePower(state, laneIndex, 'foe');
  const result = ui.clash && ui.clash[laneIndex];
  const side = (who) => lane[who].length
    ? lane[who].map((c) => cardHTML(c, {
        bonus: cardBonus(state, laneIndex, who, c),
        cls: ui.lastPlayedId === c.id ? 'just-played'
           : ui.shatteringId === c.id ? 'shattering' : '',
      })).join('')
    : `<div class="empty">${who === 'you' ? 'your cards' : 'Warden’s cards'}</div>`;
  const playable = ui.selectedId != null && lane.you.length < 3 && state.turn === 'you' && !ui.busy;
  const wonCls = result ? (result.winner === 'you' ? 'won-you' : result.winner === 'foe' ? 'won-foe' : '') : '';
  // Preview: what your power here becomes if the chosen card lands.
  let preview = '';
  if (playable) {
    const card = state.you.hand.find((c) => c.id === ui.selectedId);
    if (card) {
      lane.you.push(card);
      const projected = lanePower(state, laneIndex, 'you');
      lane.you.pop();
      preview = `<span class="preview">→ ${projected}</span>`;
    }
  }
  const damage = result && result.winner
    ? `<div class="damage ${result.winner === 'you' ? 'dealt' : 'taken'}">-${result.margin} ♥</div>` : '';
  const comboBadge = (who) => {
    const combo = comboFor(lane[who]);
    if (!combo) return '';
    const glyph = combo.suit ? SUITS[combo.suit].glyph.repeat(combo.kind === 'trio' ? 3 : 2) : '✦✦✦';
    const colour = combo.suit ? SUITS[combo.suit].color : '#ffd968';
    return `<div class="combo ${who}" style="--cc:${colour}">${glyph} ${combo.label} +${combo.bonus}</div>`;
  };
  const margin = Math.min(7, Math.abs(youPow - foePow));
  const forecast = youPow === foePow
    ? '<span class="forecast tied">clash: tied gate</span>'
    : youPow > foePow
      ? `<span class="forecast good">clash: Warden −${margin} ♥</span>`
      : `<span class="forecast bad">clash: you −${margin} ♥</span>`;
  const targeted = state.intent && !state.intent.pass && state.intent.lane === laneIndex;
  return `<section class="lane suit-${LANES[laneIndex].suit} ${playable ? 'playable' : ''} ${wonCls} ${targeted ? 'intent-target' : ''}" data-lane="${laneIndex}" data-glyph="${SUITS[LANES[laneIndex].suit].glyph}" aria-label="${LANES[laneIndex].name}">
    ${targeted ? '<div class="intent-flag">⚠ INTENT</div>' : ''}
    <div class="side">${side('foe')}</div>${comboBadge('foe')}
    <div class="banner">
      <span class="pow ${foePow > youPow ? 'lead' : ''}">${foePow}</span>
      <span style="color:${SUITS[LANES[laneIndex].suit].color}">${SUITS[LANES[laneIndex].suit].glyph}</span>
      ${LANES[laneIndex].name.toUpperCase()}
      <span class="pow ${youPow > foePow ? 'lead' : ''}">${youPow}</span>${preview}
    </div>${damage}
    <div class="forecastrow">${forecast}</div>
    ${comboBadge('you')}
    <div class="side">${side('you')}</div>
  </section>`;
}

function barHTML(state, ui, who) {
  const side = state[who];
  const isYou = who === 'you';
  const hurt = ui.hurtWho === who ? 'hurt' : '';
  return `<div class="who">
      <div class="avatar ${!isYou && ui.busy ? 'thinking' : ''}">${isYou ? '♞' : '♜'}</div>
      <div>
        <div class="name">${isYou ? 'You' : 'The Warden'}</div>
        <div class="sub">${isYou ? 'challenger of the court' : DIFFICULTIES.find((d) => d.id === state.difficulty).desc}</div>
      </div>
    </div>
    <div class="heart ${hurt}"><span class="pip">♥</span>${Math.max(0, side.heart)}</div>
    <div class="deckcount">deck ${side.deck.length} · hand ${side.hand.length}</div>
    <div class="boonchips">${(side.boons || []).map((id) => { const b = boonById(id); return b ? `<span class="boonchip" title="${esc(b.name)} — ${esc(b.text)}">${b.icon} ${esc(b.name)}</span>` : ''; }).join('')}</div>`;
}

export function tableHTML(state, ui) {
  const foeBacks = state.foe.hand.map((_, i) => {
    const tilt = (i - (state.foe.hand.length - 1) / 2) * 3;
    return `<div class="cardback" style="--tilt:${tilt}deg;--dip:${Math.abs(tilt) * 0.7}px"></div>`;
  }).join('');
  const hand = state.you.hand.map((card, i) => {
    const tilt = (i - (state.you.hand.length - 1) / 2) * 2.4;
    return cardHTML(card, {
      key: i + 1,
      style: `--tilt:${tilt}deg;--dip:${Math.abs(tilt) * 1.1}px`,
      cls: (ui.selectedId === card.id ? 'selected' : '') +
           (state.turn !== 'you' || ui.busy ? ' dim' : ''),
    });
  }).join('');
  const yourTurn = state.turn === 'you' && !ui.busy && state.phase === 'play';
  return `
  <header class="bar">
    ${barHTML(state, ui, 'foe')}
    <div class="roundbox">
      <div class="round">ROUND ${state.round}</div>
      <div class="pips">rounds won — you ${state.you.roundsWon} · Warden ${state.foe.roundsWon}</div>
    </div>
    <div class="controls">
      <button class="icon" data-action="help" title="How to play (H)">?</button>
      <button class="icon" data-action="mute" title="Sound (M)">${ui.muted ? '✕♪' : '♪'}</button>
      <button data-action="restart" title="New match">New match</button>
    </div>
  </header>
  <div class="foehand">${foeBacks}</div>
  ${(() => { const it = intentText(state); return it && state.phase === 'play'
    ? `<div class="intentstrip" ${it.suit ? `style="--ic:${SUITS[it.suit].color}"` : ''}><b>${esc(it.headline)}</b><span>${esc(it.sub)}</span></div>`
    : '<div class="intentstrip quiet"><b>WARDEN INTENT: —</b><span>revealed before your move</span></div>'; })()}
  <main class="lanes">${[0, 1, 2].map((i) => laneHTML(state, i, ui)).join('')}</main>
  <div class="bar" style="padding-top:2px">
    ${barHTML(state, ui, 'you')}
    <div class="controls">
      <button data-action="pass" ${yourTurn ? '' : 'disabled'} title="Pass (Space)">Pass</button>
    </div>
  </div>
  <div class="handwrap">
    <div class="hint" role="status" aria-live="polite">${esc(ui.hint || '')}</div>
    <div class="hand">${hand || '<div class="empty" style="color:#b9a888;font-style:italic">no cards left — pass to clash</div>'}</div>
  </div>
  <div class="toast ${ui.toast ? 'show' : ''}">${ui.toast ? esc(ui.toast.title) + (ui.toast.sub ? `<small>${esc(ui.toast.sub)}</small>` : '') : ''}</div>`;
}

export function titleHTML(ui) {
  const showcase = ['ember', 'tide', 'grove', 'gale'].map((suit, i) =>
    cardHTML({ id: -i - 1, suit, rank: 9 }, { style: `--tilt:${(i - 1.5) * 5}deg` })).join('');
  const diffs = DIFFICULTIES.map((d) =>
    `<button class="diff ${ui.difficulty === d.id ? 'chosen' : ''}" data-action="difficulty" data-diff="${d.id}">
       <div class="dname">${d.name}</div><div class="ddesc">${d.desc}</div>
     </button>`).join('');
  const rec = ui.record;
  return `<div class="screen"><div class="panel">
    <h1>EMBERCOURT</h1>
    <div class="tagline">A duel of four suits across three gates — outplay the Warden, break its Heart.</div>
    <div class="suitrow">${showcase}</div>
    <div class="cycle"><b>▲ Ember</b> burns <b>❧ Grove</b> · <b>❧ Grove</b> roots <b>≋ Gale</b> ·
      <b>≋ Gale</b> scatters <b>◠ Tide</b> · <b>◠ Tide</b> quenches <b>▲ Ember</b></div>
    <div class="featurechips"><span>⚠ Warden intent telegraphs</span><span>▲▲ Suit combos +3/+7</span><span>⚑ Boon draft every round</span><span>♛ Court abilities</span></div>
    <div class="diffrow">${diffs}</div>
    <button class="primary" data-action="start">Begin the duel</button>
    <div style="margin-top:14px"><button data-action="help">How to play</button></div>
    <div class="record">${rec.played ? `Your record: ${rec.won} won · ${rec.lost} lost · ${rec.drawn} drawn` : 'Your first duel awaits.'}</div>
  </div></div>`;
}

export function helpHTML() {
  return `<div class="screen"><div class="panel">
    <h2>How to play</h2>
    <ul class="rules">
      <li>You and the Warden each guard a <b>Heart of 36</b>. Reduce the Warden’s to zero.</li>
      <li>Each round, take turns playing <b>one card</b> into any of the three gates — or <b>pass</b>.
          When both pass in a row, the gates <b>clash</b>.</li>
      <li>A gate’s power is the sum of its cards’ ranks. A card in its <b>home gate</b> gains <b>+1</b>;
          a card whose suit <b>beats</b> the rival side’s dominant suit gains <b>+2</b> (shown as a badge).</li>
      <li>The stronger side of each gate wounds the rival Heart by the <b>margin</b> (at most 7).
          Tied gates wound no one. Played cards are then discarded; draw 3 and fight the next round.</li>
      <li><b>♛ Court cards</b> (rank 9) strike as they land: Ember burns for 2, Tide draws 2,
          Grove mends 3, Gale shatters the weakest rival card in its gate.</li>
      <li><b>⚠ Warden intent:</b> before your move the table shows the exact suit and gate the
          Warden will commit next. Counter it with the beating suit (+2), combo up in that
          gate, or concede the gate and strike elsewhere.</li>
      <li><b>Suit combos:</b> two cards of a suit in one gate are a <b>pair (+3)</b>, three a
          <b>trio (+7)</b>, three different suits a <b>rainbow (+2)</b> — for both sides.</li>
      <li><b>⚑ Boons:</b> after every clash you draft <b>1 of 3 boons</b> (War Banner, Bulwark,
          Second Wind…) and the Warden takes one too. They stack all match.</li>
      <li>Passing early banks your cards but hands the Warden the last word; feeding a lost gate
          only deepens the wound. Winning a round yields the first play of the next.</li>
      <li>Keys: <b>1–8</b> pick a card, <b>Q W E</b> choose a gate, <b>Space</b> pass, <b>H</b> help, <b>M</b> sound.
          Mouse and touch work too.</li>
    </ul>
    <div style="margin-top:20px"><button class="primary" data-action="close-help">Back to the table</button></div>
  </div></div>`;
}

export function endHTML(state, ui) {
  const won = state.winner === 'you';
  const draw = state.winner === 'draw';
  const heading = draw ? 'A DRAWN COURT' : won ? 'VICTORY' : 'DEFEAT';
  const pip = draw ? '⚖' : won ? '♛' : '♜';
  const line = draw ? 'Both Hearts stand. The court bows to neither.'
    : won ? 'The Warden’s Heart breaks. The three gates are yours.'
    : 'Your Heart falls silent. The Warden keeps its court — this time.';
  return `<div class="screen"><div class="panel">
    <div class="bigpip" style="color:${won ? '#ffd968' : draw ? '#c9a7ff' : '#ff5d6c'}">${pip}</div>
    <h2>${heading}</h2>
    <div class="tagline">${line}</div>
    <div class="endstats">
      Hearts — you <b>${Math.max(0, state.you.heart)}</b> · Warden <b>${Math.max(0, state.foe.heart)}</b><br>
      Rounds won — you <b>${state.you.roundsWon}</b> · Warden <b>${state.foe.roundsWon}</b> ·
      fought over <b>${state.round}</b> rounds
    </div>
    <button class="primary" data-action="start">Duel again</button>
    <div style="margin-top:14px"><button data-action="title">Title screen</button></div>
    <div class="record">Record: ${ui.record.won} won · ${ui.record.lost} lost · ${ui.record.drawn} drawn</div>
  </div></div>`;
}

export function boonDraftHTML(state, ui) {
  const cards = (ui.boonChoices || []).map((b, i) =>
    `<button class="booncard" data-action="boon" data-boon="${b.id}">
       <div class="boonicon">${b.icon}</div>
       <div class="boonname">${esc(b.name)}</div>
       <div class="boontext">${esc(b.text)}</div>
       <div class="boonkey">key ${i + 1}</div>
     </button>`).join('');
  return `<div class="screen"><div class="panel">
    <div class="bigpip" style="color:#ffd968">⚑</div>
    <h2>CHOOSE A BOON</h2>
    <div class="tagline">Round ${state.round} begins — momentum is yours to shape. The Warden drafts too.</div>
    <div class="boonrow">${cards}</div>
    <div class="record">Your boons: ${(state.you.boons || []).map((id) => boonById(id)?.name).join(' · ') || 'none yet'} &nbsp;|&nbsp; Warden: ${(state.foe.boons || []).map((id) => boonById(id)?.name).join(' · ') || 'none yet'}</div>
  </div></div>`;
}
