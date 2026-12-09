# A trainer's lane and a ledge's chevrons are pictures painted once

Two kinds of mark a raid paints on the ground were Phaser Graphics drawn a
pixel at a time, one `fillRect` for every pixel:
- a trainer's watched lane (and a guard's reach), with its hatching;
- the chevrons on a ledge's brow.

A Graphics draws every rect it holds again on every frame, wherever the camera
is. On Greystone Vale that was 39,000 of the 43,000 rects drawn each frame of
raid 1, for marks nearly all off the screen. On a phone at a quarter of a
laptop's speed (Chrome's CPU throttled 4x), it was about a third of the
script time spent drawing each frame.

Now each tile of a mark is a 16x16 picture painted once by a pure function
(`src/game/world/groundMarks.ts`), kept under a key that names how it looks,
and laid as one Image. A watched tile looks one of 48 ways (where the hatch
starts in it, times which sides end the watch) and a brow one of four, so the
whole vale's marks share 52 pictures at most.

## On the screen: the same

The same spot of raid 1 in Millbrook, from a build of `main` (efc08885b)
and of this branch, the camera held on it:

| | Before (`main`) | After |
|---|---|---|
| A hiker's watched lane | ![Before](lane-before.png) | ![After](lane-after.png) |
| A ledge brow's chevrons | ![Before](brow-before.png) | ![After](brow-after.png) |

The chevrons are the same to the pixel. The lane is within one step in 256 on
any channel, from blending the layers once instead of one after another.
`groundMarks.test.ts` holds every one of the 52 pictures to the old rects
laid one at a time, on three grounds, to that step.

Both raids were rolled from their own seeds, so a trainer's bag bubble and the
wild Pokémon wandering about differ between any two raids. The pictures were
taken with bag bubbles hidden; the wanderers are outside the crops.

## Each frame of raid 1

Standing at the same spot, the camera held, three 10-second windows each:

| 390x844, CPU 4x | Graphics drawn | Rects drawn | Frames in 10 s | Script per frame (median): update | render | total | 90th percentile |
|---|---|---|---|---|---|---|---|
| Before (`main`) | 159 | 43,397 | 164, 123, 147 | 12.5, 12.3, 10.4 ms | 18.1, 17.5, 15.7 ms | 30.7, 30.2, 26.1 ms | 47.0, 45.6, 36.0 ms |
| After | 32 | 4,305 | 194, 265, 216 | 10.3, 8.8, 8.6 ms | 10.9, 9.5, 10.3 ms | 21.0, 18.3, 19.0 ms | 31.1, 23.0, 25.3 ms |

Drawing a frame went from about 17 ms of script to about 10. Earlier, on one
page: hiding the 121 Graphics took render from 15.2 to 10.4 ms a frame, and
125 Images in their place left it at 9.7 ms. So an Image costs next to
nothing here.

## How it was measured

- A test-mode pixels build of `main` and of this branch
  (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --sourcemap`), each
  served by `vite preview` in turn.
- One headless Chromium from `tools/playtest/browser.mjs` at 390x844, device
  pixel ratio 3, with touch, `?menumotion=1`.
- A new save, stepped through Oak to raid 1.
- The camera was held on world pixel (2552, 712) and the game stepped two
  frames for each picture (`Page.captureScreenshot`).
- For the timing, the loop was put back on the display's frames with CPU
  throttled 4x (`Emulation.setCPUThrottlingRate`). A probe split each frame's
  script into the game's update (Phaser's prestep to prerender) and its
  render.
- The machine was shared and busy (load around 10 on 8 cores), and it draws
  WebGL in software. That holds a live page to about 30 frames a second
  whatever the game does, so script time per frame is the measure here, not
  frame rate.
