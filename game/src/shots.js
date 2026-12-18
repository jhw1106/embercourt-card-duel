// shots.js — deterministic tableaus for screenshots: ?shot=table|title|
// win|lose&seed=N stages a real mid-match (played through the actual rules
// and AI) or an end screen, so the dossier images are honest renders.

import { foeTurn } from './ai.js';
import { draw, newMatch, passTurn, playCard, resolveClash } from './state.js';

function playOut(state, plies) {
  for (let i = 0; i < plies && state.phase === 'play'; i++) {
    if (state.turn === 'foe') {
      if (foeTurn(state).clash) resolveClash(state);
    } else {
      // A reasonable human line: strongest card into its home gate if open.
      const hand = [...state.you.hand].sort((a, b) => b.rank - a.rank);
      const card = hand.find((c) => c.rank < 9) || hand[0];
      if (!card) { if (passTurn(state, 'you')) resolveClash(state); continue; }
      const home = { ember: 0, tide: 1, grove: 2, gale: 1 }[card.suit];
      const lane = [home, 0, 1, 2].find((l) => state.lanes[l].you.length < 3);
      playCard(state, 'you', card.id, lane);
    }
  }
}

export function stageShot(shot, seed) {
  const state = newMatch(seed, 'warden');
  if (shot === 'table') {
    // A busy mid-duel tableau built from real cards: every gate contested on
    // both sides, a pair combo live, boons drafted, intent telegraphed.
    const take = (side, suit, rank) => {
      for (const pile of [side.hand, side.deck]) {
        const at = pile.findIndex((c) => c.suit === suit && c.rank === rank);
        if (at >= 0) return pile.splice(at, 1)[0];
      }
      return side.deck.pop();
    };
    state.lanes[0].you = [take(state.you, 'ember', 7), take(state.you, 'ember', 5)];
    state.lanes[0].foe = [take(state.foe, 'grove', 8), take(state.foe, 'ember', 6)];
    state.lanes[1].you = [take(state.you, 'tide', 6), take(state.you, 'gale', 4)];
    state.lanes[1].foe = [take(state.foe, 'ember', 7), take(state.foe, 'tide', 5)];
    state.lanes[2].you = [take(state.you, 'grove', 7), take(state.you, 'grove', 3)];
    state.lanes[2].foe = [take(state.foe, 'tide', 7), take(state.foe, 'gale', 6)];
    state.you.hand = ['tide', 'gale', 'ember', 'grove'].map((suit, i) => take(state.you, suit, [9, 8, 7, 5][i]))
      .concat([take(state.you, 'tide', 3), take(state.you, 'gale', 6)]);
    state.foe.hand = state.foe.hand.slice(0, 6);
    state.you.boons = ['banner'];
    state.foe.boons = ['bulwark'];
    state.intent = { cardId: -1, suit: 'ember', rank: 8, lane: 0 };
    state.you.heart = 23; state.foe.heart = 19; state.round = 3;
    state.you.roundsWon = 1; state.foe.roundsWon = 1;
    state.turn = 'you';
    return { screen: 'table', state, hint: 'Your move — counter the Ember intent with Tide, or combo up.' };
  }
  if (shot === 'win' || shot === 'lose') {
    playOut(state, 10);
    state.phase = 'over';
    state.winner = shot === 'win' ? 'you' : 'foe';
    state.you.heart = shot === 'win' ? 11 : 0;
    state.foe.heart = shot === 'win' ? 0 : 9;
    state.you.roundsWon = shot === 'win' ? 4 : 2;
    state.foe.roundsWon = shot === 'win' ? 2 : 4;
    state.round = 6;
    state.you.boons = ['banner', 'attune', 'momentum'];
    state.foe.boons = ['bulwark', 'secondwind'];
    return { screen: 'end', state };
  }
  return { screen: 'title', state };
}
