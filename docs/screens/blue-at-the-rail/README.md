# BLUE at the rail

The first-hour plan Olly picked on 30 Nov 2026, NEW GAME: "Sam picks CHARMANDER. BLUE grabs the one that beats it ('SQUIRTLE beats that. Smell ya later!') and jumps first." `src/game/base/starterTable.ts` (`rivalStarterFor`) is the choice, `BaseScene.rivalTakesHisBall` the moment; `docs/agents/harbour.md` and `docs/agents/hunter.md` have the notes.

*Your rival barges up, grabs the one that beats yours, and is over the rail before you: you're already behind, and you know exactly what he'll be bringing when you're late.*

| | |
|---|---|
| `before-oak-goes-on.png` | Before, on `main` at `d416a908`: CHARMANDER handed over, and Oak goes straight on with two balls left on the rail. |
| `after-1-blue-comes-up.png` | After: between the fanfare and Oak's words, BLUE comes up the hall. |
| `after-2-squirtle-beats-that.png` | He takes SQUIRTLE, the one that beats CHARMANDER, off the rail beside you, and says so. |
| `after-3-over-the-rail.png` | And vaults the fence into the pit, first. |
| `after-4-oak-goes-on.png` | Oak goes on, with the one ball nobody took. |

## How they were made

On a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build`), a new game from the title on stepped frames: the middle ball taken and YES, then each box read whole before the next key; BLUE's walk and vault played at real speed, since Phaser's tweens keep real time rather than the stepped frames'. The before on `main`'s build the same way, each on an origin with nothing stored.
