# A lost haul, kept one raid

The first-hour plan Olly picked on 30 Nov 2026: after a raid lost, "the rod and the PIDGEY glow in the pit where Sam fell ... 'The cloud keeps them one raid. Then they're gone.'", and in the next raid "Sam snatches everything back". `src/game/run/lostHaul.ts` is the rule; `docs/agents/raid-and-stash.md` has the note.

*When you go down with something you found, it isn't gone yet: it glows where you fell, and if you go straight back down for it, it's yours again. If you don't, it's gone.*

| | |
|---|---|
| `before-through-the-telescope.png` | Before, on `main` at `d416a908`: a first raid lost to its hunter with Joy's medicine bag in the pack, and through the hall's telescope only the red cross where it fell. The next raid has nothing there. |
| `after-1-lost.png` | After: the same raid lost. What it had found (the medicine bag) is written down where the player fell; what it was packed with is lost as a wipe always loses it. |
| `after-2-through-the-telescope.png` | Home, through the telescope: a gold sparkle on the cross beside Mill Square. |
| `after-3-the-sparkle-4x.png` | The sparkle at 4x, on the cross, under the cursor's corner. |
| `after-4-your-things.png` | The next raid: a bag of the player's own, YOUR THINGS, where they fell, searched as a beaten trainer's bag is. The medicine bag is not laid again in its own place. |
| `after-5-taken-back.png` | The medicine bag back in the pack, and the raid on air. |

## How they were made

`node tools/playtest/lostHaul.mjs <test-mode build url> <dir> --port=<cdp>` on a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build`) of each, each on an origin with nothing stored: `main`'s build for the before (its checks fail there, as they should, after the telescope), this branch's for the after (every check holds). Its shots `2b-through-the-telescope` (before), and `1-result`, `2b-through-the-telescope`, `3-the-bag-opened` and `4-back-in-the-pack` (after); the 4x sparkle is the glass picture round where the driver prints the sparkle to be, scaled by nearest neighbour.
