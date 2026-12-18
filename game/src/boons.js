// boons.js — momentum boons. After every clash both duelists gain a boon:
// you draft 1 of 3, the Warden takes one of its own. Boons stack for the
// rest of the match and their icons sit on the table, so a build takes
// shape round by round: banner + attunement for lane power, bulwark to
// blunt wounds, second wind for card flow, emberheart to stay alive.

export const BOONS = [
  { id: 'banner',     icon: '⚑', name: 'War Banner',   text: '+2 power in any gate where you hold 2+ cards' },
  { id: 'attune',     icon: '◎', name: 'Attunement',   text: 'Home-gate bonus is +2 per card instead of +1' },
  { id: 'bulwark',    icon: '⛨', name: 'Bulwark',      text: 'Each clash wound you take is reduced by 1' },
  { id: 'secondwind', icon: '≋', name: 'Second Wind',  text: 'Draw 1 extra card every round' },
  { id: 'emberheart', icon: '♥', name: 'Emberheart',   text: 'Mend your Heart by 5 right now' },
  { id: 'momentum',   icon: '➤', name: 'Momentum',     text: '+3 power in a gate you are already winning' },
];

export const boonById = (id) => BOONS.find((b) => b.id === id);
export const hasBoon = (side, id) => (side.boons || []).includes(id);

// Offer three boons the side does not already own (emberheart can repeat).
export function draftBoons(state, who) {
  const owned = state[who].boons || [];
  const pool = BOONS.filter((b) => b.id === 'emberheart' || !owned.includes(b.id));
  const picks = [];
  const bag = [...pool];
  while (picks.length < 3 && bag.length) {
    picks.push(bag.splice(Math.floor(state.rng() * bag.length), 1)[0]);
  }
  return picks;
}

export function applyBoon(state, who, id) {
  const side = state[who];
  side.boons = side.boons || [];
  if (id === 'emberheart') side.heart = Math.min(42, side.heart + 5);
  else if (!side.boons.includes(id)) side.boons.push(id);
  return boonById(id);
}

// The Warden drafts greedily: survival when hurt, power otherwise.
export function wardenDraft(state) {
  const picks = draftBoons(state, 'foe');
  const want = state.foe.heart <= 14
    ? ['emberheart', 'bulwark', 'secondwind']
    : ['banner', 'momentum', 'attune', 'secondwind', 'bulwark', 'emberheart'];
  const chosen = want.map((id) => picks.find((b) => b.id === id)).find(Boolean) || picks[0];
  if (chosen) applyBoon(state, 'foe', chosen.id);
  return chosen;
}
