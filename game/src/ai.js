// ai.js — the Warden across the table. Three tempers:
//   novice — plays a decent card somewhere, passes late and loose;
//   adept  — weighs every lane margin and the cost of the card spent;
//   warden — also simulates your best reply before committing, hoards
//            court cards for the lane where they bite, and passes to
//            end a round it is already winning.

import { LANES, isCourt } from './cards.js';
import { cloneState, lanePower, legalPlays, passTurn, playCard, resolveClash } from './state.js';

// How the board looks from the foe's seat if the lanes clashed right now:
// heart swing first, then lanes held, then cards still in hand.
export function evaluate(state) {
  let score = (state.you.heart - state.foe.heart) * -6;
  for (let lane = 0; lane < 3; lane++) {
    const mine = lanePower(state, lane, 'foe');
    const theirs = lanePower(state, lane, 'you');
    const margin = mine - theirs;
    score += Math.sign(margin) * Math.min(9, Math.abs(margin)) * 2.2;
    if (margin > 0) score += 3; // a lane held is worth more than its margin
  }
  score += state.foe.hand.length * 0.7 - state.you.hand.length * 0.7;
  score += state.foe.hand.reduce((s, c) => s + (isCourt(c) ? 2.5 : c.rank * 0.12), 0);
  return score;
}

function tryPlay(state, play) {
  const sim = cloneState(state);
  playCard(sim, 'foe', play.card.id, play.lane);
  return sim;
}

// Your strongest answer to a position, from the foe's point of view.
function bestReplyScore(state) {
  let worst = evaluate(state); // you might also pass
  for (const card of state.you.hand)
    for (let lane = 0; lane < 3; lane++) {
      if (state.lanes[lane].you.length >= 3) continue;
      const sim = cloneState(state);
      playCard(sim, 'you', card.id, lane);
      worst = Math.min(worst, evaluate(sim));
    }
  return worst;
}

// Returns { card, lane } or null to pass.
export function chooseMove(state) {
  const level = state.difficulty;
  const plays = legalPlays(state, 'foe');
  if (!plays.length) return null;
  const now = evaluate(state);
  const winning = [0, 1, 2].filter((l) => lanePower(state, l, 'foe') > lanePower(state, l, 'you')).length;

  // Passing ends the round when you passed last; a Warden sitting on two
  // lanes takes the clash instead of feeding more cards into it.
  if (state.passes === 1 && winning >= 2 && level !== 'novice') return null;
  if (state.passes === 1 && winning === 3) return null;

  let best = null, bestScore = -Infinity;
  for (const play of plays) {
    const sim = tryPlay(state, play);
    let score = evaluate(sim);
    // Spending a big card for a small swing is wasteful; price it in.
    score -= play.card.rank * (level === 'novice' ? 0.15 : 0.45);
    if (isCourt(play.card) && level !== 'novice') score -= 1.2; // courts are precious
    if (play.card.suit === LANES[play.lane].suit) score += 0.6; // home lane
    if (level === 'warden') score = score * 0.45 + bestReplyScore(sim) * 0.55;
    if (level === 'novice') score += state.rng() * 9 - 2;
    if (level === 'adept') score += state.rng() * 1.6;
    if (score > bestScore) { bestScore = score; best = play; }
  }

  // Pass when no play improves the position enough to justify the card —
  // unless the foe still holds a fistful and the round is young.
  const threshold = level === 'warden' ? 0.4 : level === 'adept' ? -0.6 : -4;
  if (bestScore < now + threshold && state.foe.hand.length <= 5) return null;
  if (state.passes === 1 && bestScore < now - 1) return null;
  return best;
}

// One full foe turn, clash included. Returns events for the renderer.
export function foeTurn(state) {
  // The telegraphed intent is binding: the Warden plays the card it showed
  // you (unless passing now wins the clash outright).
  const intent = state.intent;
  state.intent = null;
  if (intent && !intent.pass) {
    const winning = [0, 1, 2].filter((l) => lanePower(state, l, 'foe') > lanePower(state, l, 'you')).length;
    const card = state.foe.hand.find((c) => c.id === intent.cardId);
    if (card && state.lanes[intent.lane].foe.length < 3 && !(state.passes === 1 && winning >= 2)) {
      const events = playCard(state, 'foe', card.id, intent.lane) || [];
      return { events, clash: false };
    }
  }
  if (intent && intent.pass) {
    return { events: [{ type: 'pass', who: 'foe' }], clash: passTurn(state, 'foe') };
  }
  const move = chooseMove(state);
  if (!move) {
    const clash = passTurn(state, 'foe');
    return { events: [{ type: 'pass', who: 'foe' }], clash };
  }
  const events = playCard(state, 'foe', move.card.id, move.lane) || [];
  return { events, clash: false };
}

export { resolveClash };
