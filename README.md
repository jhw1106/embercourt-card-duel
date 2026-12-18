# embercourt-card-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/jhw1106/embercourt-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/jhw1106/embercourt-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Embercourt** — an original card duel across three gates. You and the Warden each
guard a Heart of 36 and take turns committing one card to a gate, or passing.
Four suits chase each other in a cycle of advantage (Ember burns Grove, Grove
roots Gale, Gale scatters Tide, Tide quenches Ember): a card in its home gate
gains +1, a card whose suit beats the rival side's dominant suit gains +2.
When both pass, the gates clash and each stronger side wounds the rival Heart
by the margin — every gate shows a live clash forecast. **The Warden's intent
is telegraphed**: before your move the table shows the exact suit and gate it
will commit next, so defence is a decision — counter with the beating suit,
combo up, or concede the gate. **Suit combos** reward commitment: a pair in
one gate is +3, a trio +7, a rainbow of three suits +2. After every clash you
**draft 1 of 3 momentum boons** (War Banner, Bulwark, Second Wind, …) and the
Warden takes one too; builds stack all match. Rank-9 court cards strike as
they land — burn, draw, mend, shatter. Three Warden tempers (Novice, Adept,
and a Warden who simulates your best reply before committing), procedural
WebAudio sound, keyboard/mouse/touch, and a record kept in localStorage.
No dependencies, no network: plain static files under `game/`.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in any desktop browser. `node main.ts` hands the
game in: it copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.

Keys: `1`–`8` pick a card, `Q` `W` `E` choose a gate, `Space` pass,
`H` help, `M` sound.

## Layout

- `game/src/cards.js` — the four suits, deck, court abilities
- `game/src/state.js` — match rules: turns, lane power, clash, win/lose
- `game/src/intent.js` — the Warden's telegraphed, binding intent
- `game/src/combos.js` — pair / trio / rainbow suit combos
- `game/src/boons.js` — momentum boon draft between rounds
- `game/src/ai.js` — the Warden's three difficulties
- `game/src/render.js` — table, title, help and end screens
- `game/src/audio.js` — synthesized sound, no audio files
- `game/src/main.js` — conductor: input, sequencing, persistence
- `game/src/shots.js` — deterministic screenshot tableaus (`?shot=table&seed=1`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=51x3fk71&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
