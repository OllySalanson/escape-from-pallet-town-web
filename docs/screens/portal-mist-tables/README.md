# The portal's mist is laid from tables

When THE RAID ARENA's rim card is up, the portal shows the pit's floor with mist
drifting over it. The mist moves a pixel about seven times a second, and each
move draws the floor again with the mist laid over it: 304x300 pixels, about
55,000 of them inside the hole.

On `main` the mist was worked out a pixel at a time. Each pixel took two
remainders to find the mist under it and a blend for each of its three colours.
It read the pictures through `ImageData.data`, which is a browser getter, about
eight times a pixel. On a phone at a quarter of a laptop's speed (Chrome's CPU
throttled 4x), each move cost 17 ms of script: a frame's whole budget, seven
times a second, for as long as the player stands at the rim choosing where to
land.

`layMist` (`src/game/base/portalMist.ts`) lays the same mist from three tables:
- which column of the mist each column of the floor reads this step;
- whether the mist is there at all;
- what the blend makes of each of a channel's 256 values.

The blend table is filled by the very sum it replaces, on a
`Uint8ClampedArray`, so every value rounds as it did. `drawFloor` also draws
into one kept picture rather than a new one every step.

Nothing on screen changes, to the byte: `portalMist.test.ts` holds `layMist` to
the old loop, copied word for word, over random floors and mists at 9 steps,
4 inks and 3 shares.

## Measured

`ArenaPortalView.drawFloor`, one call, timed in the page with the rim card up on a
new save (390x844 at device pixel ratio 3, touch). Each figure is from 9 batches
of 10 calls, taken one after another in one session against a test-mode pixels
build of each:

| `drawFloor`, one call | `main` | Tables |
|---|---|---|
| Full speed, median | 5.6 ms | 0.69 ms |
| Full speed, fastest batch | 4.2 ms | 0.49 ms |
| CPU 4x, median | 17.0 ms | 2.2 to 4.0 ms |
| CPU 4x, fastest batch | 13.3 ms | 0.54 to 1.6 ms |

The two 4x rows on the right are two runs. The machine was shared and busy
(load 10 to 16 on 8 cores), so the medians move about, and the fastest batch is
the steadier figure.

A CPU profile of the card left up at 4x says the same in the frame:
- `main` (6.3 s sampled): `drawFloor` was the busiest function, 1,085 ms of its own time.
- With the tables (10.5 s sampled): `layMist` was 102 ms.

A Node bench of the loop alone on the same 304x300 floor (CPU time, so a paused
process cannot add to it):
- the same bytes at every step;
- 0.63 ms against 0.22 ms.

That understates `main`'s cost in the browser, where every pixel also went
through the `ImageData.data` getter.

## How it was measured

- `VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --sourcemap` of `main`
  (3c9b75a57) and of this branch, each served by `vite preview` in turn.
- One headless Chromium from `tools/playtest/browser.mjs` at 390x844, a new
  save, OK pressed through Oak and the partner, until the hall's
  `portal.phase` read `open`.
- In the page: `portal.mistStep += 1; portal.drawFloor()` ten times, nine
  times over, timed with `performance.now()`. Then the same with CPU throttled
  4x (`Emulation.setCPUThrottlingRate`).
- The profile is `Profiler.start` over ten seconds of the loop on the display's
  frames, read through the build's source maps.
