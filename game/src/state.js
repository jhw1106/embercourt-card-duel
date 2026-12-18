// state.js — the match rules of Embercourt, with no rendering in sight.
// Two duelists, three lanes. On your turn you play one card into a lane or
// pass; when both pass in a row the lanes clash: each lane's stronger side
// wounds the rival Heart by the margin. First Heart to fall loses.

import { LANES, SUIT_KEYS, isCourt, makeDeck, mulberry32, suitBeats } from './cards.js';
import { comboBonus } from './combos.js';
import { hasBoon } from './boons.js';

export const START_HEART = 36;
export const HAND_START = 7;
export const HAND_MAX = 8;
export const DRAW_PER_ROUND = 3;
export const LANE_MAX = 3;
export const MARGIN_CAP = 7;

export function newMatch(seed, difficulty) {
  const rng = mulberry32(seed);
  const mk = () => ({ heart: START_HEART, deck: makeDeck(rng), hand: [], roundsWon: 0, boons: [] });
  const state = {
    rng, difficulty, round: 0, turn: 'you', starter: 'you',
    you: mk(), foe: mk(),
    lanes: LANES.map(() => ({ you: [], foe: [] })),
    passes: 0, phase: 'play', winner: null, log: [], intent: null,
  };
  draw(state.you, HAND_START);
  draw(state.foe, HAND_START);
  state.round = 1;
  return state;
}

export function draw(side, n) {
  let drawn = 0;
  while (drawn < n && side.deck.length && side.hand.length < HAND_MAX) {
    side.hand.push(side.deck.pop());
    drawn++;
  }
  // Keep the hand readable: grouped by suit, strongest first.
  const order = { ember: 0, tide: 1, grove: 2, gale: 3 };
  side.hand.sort((a, b) => order[a.suit] - order[b.suit] || b.rank - a.rank);
  return drawn;
}

const other = (who) => (who === 'you' ? 'foe' : 'you');

// The suit carrying the most rank on one side of a lane, or null on a tie.
export function dominantSuit(cards) {
  const totals = {};
  for (const c of cards) totals[c.suit] = (totals[c.suit] || 0) + c.rank;
  let best = null, bestTotal = 0, tied = false;
  for (const suit of SUIT_KEYS) {
    const t = totals[suit] || 0;
    if (t > bestTotal) { best = suit; bestTotal = t; tied = false; }
    else if (t === bestTotal && t > 0) tied = true;
  }
  return tied ? null : best;
}

// Power of one side of a lane: rank sum, +1 per card matching the lane's
// suit, +2 per card whose suit beats the rival side's dominant suit.
export function lanePower(state, laneIndex, who) {
  const lane = state.lanes[laneIndex];
  const mine = lane[who], theirs = lane[other(who)];
  const rivalDominant = dominantSuit(theirs);
  let power = 0;
  const homeBonus = hasBoon(state[who], 'attune') ? 2 : 1;
  for (const c of mine) {
    power += c.rank;
    if (c.suit === LANES[laneIndex].suit) power += homeBonus;
    if (rivalDominant && suitBeats(c.suit, rivalDominant)) power += 2;
  }
  power += comboBonus(mine); // pair +3, trio +7, rainbow +2
  if (hasBoon(state[who], 'banner') && mine.length >= 2) power += 2;
  if (hasBoon(state[who], 'momentum') && mine.length) {
    const rivalRaw = theirs.reduce((sum, c) => sum + c.rank, 0);
    if (power > rivalRaw) power += 3;
  }
  return power;
}

export function legalPlays(state, who) {
  const plays = [];
  for (const card of state[who].hand)
    for (let lane = 0; lane < 3; lane++)
      if (state.lanes[lane][who].length < LANE_MAX) plays.push({ card, lane });
  return plays;
}

// Play a card; returns the events the renderer should celebrate.
export function playCard(state, who, cardId, laneIndex) {
  const side = state[who], rival = state[other(who)];
  const at = side.hand.findIndex((c) => c.id === cardId);
  if (at < 0 || state.lanes[laneIndex][who].length >= LANE_MAX) return null;
  const [card] = side.hand.splice(at, 1);
  state.lanes[laneIndex][who].push(card);
  state.passes = 0;
  const events = [{ type: 'play', who, card, lane: laneIndex }];
  if (isCourt(card)) events.push(...courtAbility(state, who, card, laneIndex));
  state.turn = other(who);
  checkEnd(state);
  return events;
}

function courtAbility(state, who, card, laneIndex) {
  const side = state[who], rival = state[other(who)];
  if (card.suit === 'ember') {
    rival.heart -= 2;
    return [{ type: 'court', who, suit: 'ember', text: 'Ember court burns the rival Heart for 2' }];
  }
  if (card.suit === 'tide') {
    const n = draw(side, 2);
    return [{ type: 'court', who, suit: 'tide', text: `Tide court draws ${n} card${n === 1 ? '' : 's'}` }];
  }
  if (card.suit === 'grove') {
    side.heart = Math.min(START_HEART, side.heart + 3);
    return [{ type: 'court', who, suit: 'grove', text: 'Grove court mends its Heart by 3' }];
  }
  const foes = state.lanes[laneIndex][other(who)];
  if (!foes.length)
    return [{ type: 'court', who, suit: 'gale', text: 'Gale court finds nothing to shatter' }];
  let weakest = 0;
  foes.forEach((c, i) => { if (c.rank < foes[weakest].rank) weakest = i; });
  const [gone] = foes.splice(weakest, 1);
  return [{ type: 'court', who, suit: 'gale', shattered: gone, lane: laneIndex,
            text: `Gale court shatters a ${gone.rank} in ${LANES[laneIndex].name}` }];
}

export function passTurn(state, who) {
  state.passes++;
  state.turn = other(who);
  return state.passes >= 2; // true: the lanes clash now
}

// Resolve all three lanes; returns per-lane results for the clash animation.
export function resolveClash(state) {
  const results = [];
  let youLanes = 0, foeLanes = 0;
  for (let lane = 0; lane < 3; lane++) {
    const youPower = lanePower(state, lane, 'you');
    const foePower = lanePower(state, lane, 'foe');
    let margin = Math.min(MARGIN_CAP, Math.abs(youPower - foePower));
    let winner = null;
    if (youPower > foePower) {
      winner = 'you'; youLanes++;
      if (hasBoon(state.foe, 'bulwark')) margin = Math.max(0, margin - 1);
      state.foe.heart -= margin;
    }
    if (foePower > youPower) {
      winner = 'foe'; foeLanes++;
      if (hasBoon(state.you, 'bulwark')) margin = Math.max(0, margin - 1);
      state.you.heart -= margin;
    }
    results.push({ lane, youPower, foePower, winner, margin });
  }
  if (youLanes > foeLanes) state.you.roundsWon++;
  if (foeLanes > youLanes) state.foe.roundsWon++;
  state.lanes = LANES.map(() => ({ you: [], foe: [] }));
  state.passes = 0;
  state.starter = youLanes >= foeLanes ? 'foe' : 'you'; // round winner yields first play
  state.turn = state.starter;
  if (!checkEnd(state)) {
    state.round++;
    draw(state.you, DRAW_PER_ROUND + (hasBoon(state.you, 'secondwind') ? 1 : 0));
    draw(state.foe, DRAW_PER_ROUND + (hasBoon(state.foe, 'secondwind') ? 1 : 0));
    if (!state.you.hand.length && !state.foe.hand.length) checkEnd(state, true);
  }
  return results;
}

function checkEnd(state, exhausted = false) {
  if (state.phase === 'over') return true;
  const youDead = state.you.heart <= 0, foeDead = state.foe.heart <= 0;
  if (youDead || foeDead || exhausted) {
    state.phase = 'over';
    state.winner = youDead && foeDead ? 'draw'
      : foeDead ? 'you' : youDead ? 'foe'
      : state.you.heart === state.foe.heart ? 'draw'
      : state.you.heart > state.foe.heart ? 'you' : 'foe';
    return true;
  }
  return false;
}

// Deep-enough copy for the AI to think with (cards are immutable).
export function cloneState(state) {
  const copySide = (s) => ({ heart: s.heart, deck: [...s.deck], hand: [...s.hand], roundsWon: s.roundsWon, boons: [...(s.boons || [])] });
  return {
    rng: state.rng, difficulty: state.difficulty, round: state.round,
    turn: state.turn, starter: state.starter,
    you: copySide(state.you), foe: copySide(state.foe),
    lanes: state.lanes.map((l) => ({ you: [...l.you], foe: [...l.foe] })),
    passes: state.passes, phase: state.phase, winner: state.winner, log: [], intent: state.intent ? { ...state.intent } : null,
  };
}
