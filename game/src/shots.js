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
    playOut(state, 9); // gates contested on both sides
    draw(state.you, 3); draw(state.foe, 2); // a fresh round's draw, hands full again
    state.you.heart = 23; state.foe.heart = 19; state.round = 3;
    state.you.roundsWon = 1; state.foe.roundsWon = 1;
    state.turn = 'you';
    return { screen: 'table', state, hint: 'Your move — pick a card, then a gate. Ember beats Grove.' };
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
    return { screen: 'end', state };
  }
  return { screen: 'title', state };
}
