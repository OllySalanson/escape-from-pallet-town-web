# The standing board measures a keeper's district without building the vale again

CONTINUE on a save past the mission ladder opens on THE HARBOUR. Its door
captions ask the standing board what it is offering, and the board measures
the vale for its jobs. On a phone at a quarter of a laptop's speed (Chrome's
CPU throttled 4x), the title sat still for nine seconds after the tap.

Most of that frame was Greystone Vale being built twice:
1. once in the save's own door state, which is the ground the board deals on;
2. once more for each keeper the player can walk up to today, with that
   keeper's doors open, to find the district behind them.

The game keeps only one build of the vale (about 86 MB each), so the second
build also threw away the first.

The second build is not needed. A keeper's win changes what is solid on their
own gate tiles and nowhere else, and every gate tile is ground once open.
`gates.test.ts` already held every door on the game's maps to both rules, and
a map file's keeper door is sandbags on its own ground, so the same by
construction. So the district is the ground's own walls with those tiles
opened: `wallsWithKeeperBeaten` in `src/game/world/gates.ts`.

![Frame times after CONTINUE, before and after](continue-frames-390x844-cpu4x.svg)

| CONTINUE, 390x844, CPU 4x | Before (`main`) | After |
|---|---|---|
| The frame that held the title | 9,057 ms | 6,114 ms |
| Inside it: building the vale | 5,550 ms (twice) | 2,902 ms (once) |
| Inside it: the harbour's door captions | 7,221 ms | 4,504 ms |

The build left is the board's own ground, in the save's door state. The next
fix builds the parts of the vale no door changes once, so a build in any door
state costs a fraction of it.

## The boards are the same

- `gates.test.ts` adds a test: for every keeper on every map, the walls with
  the keeper's tiles opened are the walls of the map built with the keeper
  beaten. It asks with every door shut, and again with every other keeper on
  the map beaten. With the helper broken to open nothing, it fails.
- A one-off script dealt boards with `main`'s `standingBoard.ts` and this
  one side by side:
  - 60 seeds, three rounds, every gate state the board's own tests use;
  - with the shipped roster and with nothing retired;
  - result: 5,760 boards, 7,740 of their jobs behind a gate, all identical,
    and 20,160 job walks the same to the step.

## How it was measured

- A test-mode pixels build of `main` (3c9b75a57) and of this branch
  (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --sourcemap`), each
  served by `vite preview` in turn.
- One headless Chromium from `tools/playtest/browser.mjs` at 390x844, device
  pixel ratio 3, with touch, on a save that had played every mission
  (`?menumotion=1`).
- On the title, CPU throttled 4x (`Emulation.setCPUThrottlingRate`) and the
  loop put back on the display's own frames at 60. Then one tap on CONTINUE,
  with a probe logging every `requestAnimationFrame` and a CPU profile
  (`Profiler.start`) read through the build's source maps.
- This machine draws WebGL in software, so the frames between the bars are
  the machine's, not the game's. The bar that matters is one frame of the
  game's own script, and the profile accounts for it.
