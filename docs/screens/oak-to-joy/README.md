# Home from the first raid, Oak takes you to Joy

The captain, 1 Dec 2026, home from his first raid as a new player: "I thought Oak was going to take me to Nurse Joy to get my Charmander healed, and that's how you unlock the first bit of smoke." `src/game/base/oakEscort.ts` is the beat and its words, `src/game/base/scriptedWalker.ts` walks Oak and Joy, and `docs/agents/harbour.md` has the note.

| | |
|---|---|
| `before-1-home.png` | Before, on `main` at `cb53a4da`: home from a first raid with CHARMANDER on 7 HP of 18. BLUE goes back over the rail, and Oak stands there. |
| `before-2-out-alone.png` | Before: the player walks out on their own, and the first bank of cloud goes up the avenue past them. CHARMANDER is still on 7 HP. |
| `after-1-oak-at-the-rail.png` | After: Oak at the rail says "Let's get CHARMANDER seen to. JOY's just outside - follow me!" |
| `after-2-down-the-avenue.png` | After: down FOSSIL AVENUE with him, a pace behind and to his side, CHARMANDER at the player's heel. |
| `after-3-joy-heals.png` | After: in a line before Joy (the player, CHARMANDER, Oak), CHARMANDER shining white with a chime of her jingle as she heals it. |
| `after-4-the-flash.png` | After: the breath has gone up the avenue, and FireRed's flash runs out through the grey square from where Joy stands. |
| `after-5-joy-alone.png` | After, the other way in: a player in the yard without Oak (a reload part way through his walk) finds Joy waiting at the shore, and she heals them when spoken to. |
| `strip.png` | Eight moments of it at half size, left to right and top to bottom: Oak at the rail, out through the door, down the avenue, Oak asking Joy, CHARMANDER shining, the breath, the flash, and the square awake as Oak goes back up the avenue. |

## How they were made

On test-mode builds made with `VITE_EPTW_TEST_MODE=pixels` (a build made with `=1` is in the Canvas mode at every URL, and Canvas draws no tints): `node tools/playtest/oakToJoy.mjs <build url> <dir> --port=<cdp>` on this branch's build, and with `--before` on `main`'s, each on a cleared origin. Every check passes. `after-5-joy-alone.png` is `04-joy-at-the-shore.png` from `node tools/playtest/harbourCloud.mjs <build url>?testmode=pixels <dir> --port=<cdp>`.
