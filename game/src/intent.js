// intent.js — the Warden's telegraphed intent. Before your move the table
// shows exactly which suit the Warden will commit next and to which gate
// (its real planned card, chosen by its own AI and then binding). That
// turns defence into a decision: answer with the suit that beats it for
// +2, complete a combo in that gate, or concede the gate and strike
// elsewhere. A court intent is flagged — expect the court ability too.

import { LANES, SUITS } from './cards.js';
import { chooseMove } from './ai.js';

// Compute and store the Warden's next committed play (or its pass).
export function refreshWardenIntent(state) {
  if (state.phase !== 'play' || !state.foe.hand.length) { state.intent = null; return null; }
  const move = chooseMove(state);
  state.intent = move
    ? { cardId: move.card.id, suit: move.card.suit, rank: move.card.rank, lane: move.lane }
    : { pass: true };
  return state.intent;
}

export function intentText(state) {
  const intent = state.intent;
  if (!intent) return null;
  if (intent.pass) return { headline: 'WARDEN INTENT: PASS', sub: 'It will pass — pass back to clash, or play on for free', suit: null };
  const suit = SUITS[intent.suit];
  const counter = Object.keys(SUITS).find((k) => SUITS[k].beats === intent.suit);
  const threat = intent.rank === 9 ? '♛ COURT' : intent.rank >= 7 ? 'heavy card' : intent.rank >= 4 ? 'mid card' : 'light card';
  return {
    headline: `WARDEN INTENT: ${suit.glyph} ${suit.name} → ${LANES[intent.lane].name}`,
    sub: `${threat} incoming — counter with ${SUITS[counter].glyph} ${SUITS[counter].name} (+2), combo up, or concede the gate`,
    suit: intent.suit, lane: intent.lane,
  };
}
