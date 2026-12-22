# Coming home paints the pit's floor once

Back from a raid, OK on the result screen walks the player into THE RAID ARENA,
and the pit shows the fog the raid lifted. On a phone at a quarter of a laptop's
speed (Chrome's CPU throttled 4x, the usual stand-in for a mid-range phone),
the result screen sat still for eight seconds after OK.

One frame held almost all of it, and the profile names what it was doing: it
painted the pit's 1024x1024 floor three times. The hall painted the floor for
itself, and then the fog lift painted the floor as it stood at the jump and the
floor as it is now, to find what had lifted between them. The second and third
paints had exactly the same inputs as the first paint and as the hall's paint from
before the jump. Each is a million pixels of cloud noise.

`paintedPitFloor` (`src/game/base/arenaPit.ts`) keeps the last two floors painted,
by everything they were painted from (`pitFloorKey`: the light, the held cloud,
the picture and the ground under it), so the same floor is handed back rather
than painted again. Every pixel is the same as before: a kept floor is
`paintPitFloor`'s own picture, and `arenaPit.test.ts` checks it to the byte.

![Frame times coming home, before and after](home-frames-390x844-cpu4x.svg)

| Raid 1's homecoming, 390x844, CPU 4x | Before (`main`) | After |
|---|---|---|
| The frame that held the result screen | 8,116 ms | 3,817 ms |
| Inside it: the fog lift's two paints and diff | 4,511 ms | 173 ms |
| Inside it: the hall's own build, one paint included | 3,125 ms | 3,037 ms |

The 3.8 seconds left are the hall's own build, and the fog lift's later frames
are still 200 to 300 ms each. Both are separate fixes, ranked in the phone hunt's
report.

## How it was measured

- A test-mode pixels build of `main` at 3c9b75a57, and of this branch
  (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --sourcemap`), served by
  `vite preview`.
- One headless Chromium from `tools/playtest/browser.mjs` at 390x844, device
  pixel ratio 3, with touch. The page was `?menumotion=1`, so screens move as
  they do in the shipped game.
- A new save, raid 1 played by touch with the loop stepped, then CPU throttled 4x
  (`Emulation.setCPUThrottlingRate`). The loop was put back on the display's own
  frames at 60 (`forceSetTimeOut` off, `targetFps` 60) for 22 seconds from one
  tap on OK.
- A probe in the page logged every `requestAnimationFrame` time, which is what
  the chart draws, and every long animation frame with its scripts. A CPU
  profile (`Profiler.start`), read through the build's source maps, named the
  functions.
- This machine draws WebGL in software, which caps any live page at about 30
  frames a second whatever the game does. So the frame rate between the bars is
  the machine's, not the game's. The bar that matters is one frame of the
  game's own script, and the profile accounts for all of it.
