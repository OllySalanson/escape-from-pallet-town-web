# On air

The first-hour plan Olly picked on 30 Nov 2026, decision 6: "When Sam lifts the parcel, the pit's beam comes down on Sam, and the stands are heard on the radio." `src/game/world/onAir.ts` is the rule; `docs/agents/world-mechanics.md` has the note.

*When you pick up what you came for, a beam of light comes down on you out of the sky and a crowd goes "Ooooooh!" on your radio: you are on the telly, everybody is watching, and when a rival spots you the whole house gasps.*

| | |
|---|---|
| `before-the-lift.png` | Before, on #1103's head: Joy's medicine bag picked up in Millbrook, and nothing changes. |
| `after-1-the-beam-comes-down.png` | After: the moment it is picked up, the beam comes down on the player. |
| `after-2-ooh.png` | The stands are heard on the radio: a little crowd and "Ooooooh!" in the corner, for two seconds. |
| `after-3-settled.png` | The moment over, the beam settles to a faint column that stays on the player for the rest of the raid. |
| `after-4-gasp.png` | The first raid's hunter comes out and sees the player: the screen's edges flush red, and the stands GASP in red. |
| `after-5-gasp-chip-4x.png` | The GASP chip at 4x: three heads in the stands' shirts, jumping, and the word in the clock's alarm red. |

## How they were made

`node tools/playtest/onAir.mjs <test-mode build url> <dir> --port=<cdp>` on a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build`) of each, the before on #1103's head (`git archive` into a scratch folder; its checks fail there, as they should), each on an origin with nothing stored. Its shots `2-ooh` (before), and `1-the-beam-comes-down`, `2-ooh`, `3-settled` and `5-gasp` (after); the 4x chip is `5-gasp`'s top-left corner scaled by nearest neighbour.
