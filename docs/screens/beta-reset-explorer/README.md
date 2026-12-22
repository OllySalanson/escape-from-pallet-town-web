# The beta reset takes the explorer run too

The one-time reset of the beta's saves (`src/game/save/betaReset.ts`) promised to take "the game and everything that belongs to it - ... the explorer run". It named the map maker's TRY IT key where it meant the explorer run's, so every device it ran on kept the beta's explorer run. The title said THE GAME HAS STARTED OVER, and EXPLORE offered to CARRY ON the beta's run (the old-saves bug hunt, 15 Dec 2026, finding F2).

Now the reset takes the explorer run with the game. A device the first reset already ran on is put right once more as the page opens, behind a mark of its own: its explorer run is taken while the title still owes word that its game was taken. After that, a new explorer run is never taken.

- `title-1280x720.png` - the title on such a device, the same before and after: Oak's line over NEW GAME, the cursor on EXPLORE.
- `before-1280x720.png` - EXPLORE before the fix: EXPLORER RUN, CARRY ON, on the beta's run.
- `after-1280x720.png` - EXPLORE after the fix: there is no run to carry on, so it asks the sandbox question a first EXPLORE asks.
- `after-plain-url-1280x720.png` - the same, on the dev server's plain URL, where the reset itself ran as the page loaded.

## How they were made

The device is the bug hunt's own: `f2-beta-device-after-reset.storage.json` from `eptw-bughunt-saves-1215/saves/`, a real explorer run with the reset's mark and notice beside it, as the first reset left it.

- **Before:** that storage as it is.
- **After:** the same storage after the fixed `resetBetaSaves` ran over it with `vite-node`, as the next page load runs it.

Each was seeded into a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served statically, at 1280x720. A test-mode page never runs the reset, so the seed is the whole difference. On each, ArrowDown, ArrowRight and Space were pressed as keys.

The plain-URL picture comes from `npm run dev` with no test mode, which runs the reset on load. The page was loaded once, `localStorage` was cleared and seeded with the same device, and then the page was reloaded. After the reload, storage held the mark, the notice and the new `reset.guided-missions.explorer` mark, and no `save.playtest.v1`. An explorer run written after that was still there on the next reload.
