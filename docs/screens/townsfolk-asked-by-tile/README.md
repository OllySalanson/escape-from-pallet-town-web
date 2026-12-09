# The street costs a raid frame half what it did

A raid on Greystone Vale has 464 townsfolk keeping a beat, and every frame
moves them on (`WorldScene.advanceIdleFigures`). On a phone at a quarter of a
laptop's speed (Chrome's CPU throttled 4x, 390x844), that cost 3 to 4 ms of
every raid frame, standing in Millbrook. Most of it was two things:

- **Whether a tile is free asked every entity on the map.** Each beat asks
  whether the tile a townsperson would step onto is free (`isBlocked`). That
  asked `entityHolds` of all 1,078 entities on the vale, about twenty times a
  frame. Now `entitiesHolding` asks only the few that could be on the tile:
  - those put on it;
  - the boulders, which are wherever they were pushed;
  - the townsfolk whose beat has them on it now.

  The same lookup answers OK's tap, the hint line's door, and what lies
  underfoot.
- **Every townsperson's frame was set every frame.** `placeFigure` set each
  sprite's frame whether it had changed or not, and setting a frame sizes the
  sprite again. Now it sets one only when it is another.

The first raid's Pidgey's "!" also works out only that Pidgey's place, not the
whole street's.

Nothing on the screen changes, so there is no picture. `figureAtTile.test.ts`
holds the new lookup to the old question on the real vale. It moves every
third townsperson mid-step, then asks over a thousand tiles (everything
anything stands on, and the tiles beside it). On each, `entitiesHolding` must
name the same entities, in the same order, as asking every entity on the map.

## The numbers

Raid 1 at 390x844, CPU throttled 4x, standing in Millbrook. Builds of `main`
(476c69d77) and of the branch were measured in turn, twice each.

**Live**: the street's own time in each frame, over 10 seconds of the game
running:

| ms a frame | Before (`main`) | After |
|---|---|---|
| Median | 4.7, 3.4, 2.9, 3.0 | 1.4, 1.2, 1.3, 1.0 |
| Mean | 5.7, 3.8, 3.1, 3.1 | 1.6, 1.6, 1.5, 1.3 |
| 90th percentile | 10.1, 7.4, 5.5, 4.9 | 3.5, 3.6, 2.4, 3.4 |

**Bench**: the street moved on 300 frames of 16 ms in a row, the loop paused,
three runs a build:

| ms a frame | Before (`main`) | After |
|---|---|---|
| First round | 1.79, 1.52, 1.49 | 1.01, 1.14, 0.98 |
| Second round | 1.65, 1.49, 1.40 | 0.71, 0.65, 0.61 |

A live frame is longer than the bench's 16 ms. The game ran at 12 to 20 frames
a second here, so each live frame holds more beats, and each beat asks its
tiles.

## How it was measured

- A test-mode pixels build of each
  (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --sourcemap`), served
  by `vite preview` in turn.
- One headless Chromium from `tools/playtest/browser.mjs` at 390x844, device
  pixel ratio 3, with touch, and a new save stepped through Oak to raid 1.
- The live numbers put the loop back on the display's frames with CPU
  throttled 4x (`Emulation.setCPUThrottlingRate`). The scene's
  `advanceIdleFigures` was wrapped on the page to time each call
  (`performance.now()`).
- The bench called the scene's own `advanceIdleFigures(16)` 300 times in a row
  on the paused page, at the same throttle.
- The machine was shared with other work (load 11 to 15 on 8 cores), so
  compare the halves of each table, not one table with another.
