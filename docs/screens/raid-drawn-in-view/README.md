# A raid draws only what the camera could show

Phaser draws every sprite and image on a scene's list for every camera,
wherever it stands. A raid on Greystone Vale holds about 1,450 of them: every
townsperson, trainer, Pokémon, cache, sign and mark on the whole map. Only
about 140 to 260 are ever near the screen. On a phone at a quarter of a
laptop's speed (Chrome's CPU throttled 4x), drawing the rest cost every frame
about 5 ms.

`display/viewCulling.ts` now has the raid's camera hand the renderer only what
could show. A sprite or image whose rectangle lies more than two tiles outside
the camera's view is left out of the drawing; anything else is drawn as
before:
- a picture pinned to the screen or turned;
- a tile layer, a container, a graphics or a text.

Only the drawing is filtered. What is on the list, visible and placed is
untouched, so nothing the game asks of a picture changes.

## On the screen: the same frame

One frame of raid 1 in Millbrook, from the branch's build, drawn twice with
nothing moved between: once with the cull and once without.

| Without the cull (1,423 drawn) | With it (261 drawn) |
|---|---|
| ![Without](frame-before.png) | ![With](frame-after.png) |

The two are the same to the pixel. Nothing within two tiles of the edge is
left out, so nothing is drawn late as it walks in.

## Each frame of raid 1

The same page, four 10-second windows at 4x, standing in Millbrook. The cull
was put in and taken out on the live page, so both halves are the same raid
at the same moment:

| 390x844, CPU 4x | Without | With |
|---|---|---|
| Render per frame, median | 12.4, 13.0 ms | 8.0, 7.6 ms |
| Whole frame's script, median | 28.8, 27.3 ms | 22.8, 19.7 ms |
| 90th percentile | 43.7, 37.9 ms | 31.0, 28.0 ms |

From a build of `main` (371c1c495) and of this branch, each in its own raid 1:

| 390x844, CPU 4x | Before (`main`) | After |
|---|---|---|
| Render per frame, standing, three windows | 17.1, 17.0, 16.8 ms | 12.6, 13.2, 12.9 ms |
| Render per frame, walking 8 s | 19.3 ms | 14.0 ms |

The machine was busier for the second table (load 14 to 19 on 8 cores), so
its update half and frame rates are not worth comparing. The drawing is.
These builds don't have #1760's change, so the lanes' Graphics are still in
both; with #1760 as well, a raid frame is drawn in about 5 ms less again.

## How it was measured

- A test-mode pixels build of each
  (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --sourcemap`), served
  by `vite preview` in turn.
- One headless Chromium from `tools/playtest/browser.mjs` at 390x844, device
  pixel ratio 3, with touch, `?menumotion=1`, and a new save stepped through
  Oak to raid 1.
- The timings put the loop back on the display's frames with CPU throttled 4x
  (`Emulation.setCPUThrottlingRate`). A probe split each frame's script into
  the game's update (Phaser's prestep to prerender) and its render.
- The pictures: with the loop paused, the renderer drew one frame
  (`renderer.preRender()`, `game.scene.render()`, `renderer.postRender()`) with
  the cull in place, then again with the scene's
  `cameras.getVisibleChildren` back to Phaser's own, and each was captured
  (`Page.captureScreenshot`). The game's area, 390x460, is shown at its own
  pixels.
- The machine draws WebGL in software, which holds a live page to about 30
  frames a second whatever the game does, so script time per frame is the
  measure here, not frame rate.
