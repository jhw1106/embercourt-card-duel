// combos.js — suit combos: committing matching suits to one gate pays off.
// Two cards of a suit in a lane form a PAIR (+3 power); all three a TRIO
// (+7). Three different suits form a RAINBOW (+2). Combos are symmetric —
// the Warden hunts them too — and they show as badges on the table so a
// threat (or an opportunity) reads at a glance.

export function comboFor(cards) {
  if (cards.length < 2) return null;
  const counts = {};
  for (const c of cards) counts[c.suit] = (counts[c.suit] || 0) + 1;
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const [suit, n] = entries[0];
  if (n === 3) return { kind: 'trio', suit, bonus: 7, label: 'TRIO COMBO' };
  if (n === 2) return { kind: 'pair', suit, bonus: 3, label: 'PAIR COMBO' };
  if (cards.length === 3) return { kind: 'rainbow', suit: null, bonus: 2, label: 'RAINBOW' };
  return null;
}

export const comboBonus = (cards) => comboFor(cards)?.bonus || 0;

// Would adding this card complete a combo? Used for hand hints.
export function comboHint(cards, card) {
  const before = comboBonus(cards);
  const after = comboFor([...cards, card]);
  if (after && after.bonus > before) return after;
  return null;
}
