# Name plates and quick phrases at the screen's size

On a phone held upright the harbour is drawn twice over (`src/game/base/harbourZoom.ts`,
#1800), and its captions, dialogue box and hint stay their own size. Another
player's name plate and a quick phrase's bubble did not: they were drawn at the
world's zoom, so DEXHUNTER's plate was twice the size of a caption and ran off
the side of the screen, and the player's own HELLO! was twice the plate beside
it. They are now drawn at one over the zoom, as a caption is, and seated,
spread and stacked in the world's pixels at that size (`unit` in
`base/harbourFigures.ts` and `base/speechBubble.ts`).

The player stands on the carpet before THE RAID ARENA with the names up, and
has just said HELLO! by tapping SAY and OK on the pad.

## A phone held upright, 390x844

| Before | After |
|---|---|
| ![](yard-iphone-before.png) | ![](yard-iphone-after.png) |

## An iPhone SE, 375x667

| Before | After |
|---|---|
| ![](yard-small-before.png) | ![](yard-small-after.png) |

## A desk window, 1280x720 - as it was

Not zoomed, so nothing changes: the plates and the bubble are the same pixel for
pixel (DEXHUNTER's, OG-NELL's and HELLO! cropped and compared). What differs is
a regular walking at the left and the chimney's smoke, caught a frame apart.

| Before | After |
|---|---|
| ![](yard-desk-before.png) | ![](yard-desk-after.png) |

## How they were made

Against test-mode builds (`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of
`main` at #1800 and of this branch, from a save played on a phone to mission 14,
at night:

```
node tools/playtest/platesAndPhrase.mjs <url> yard-iphone.png --save=<save.json> --device=iphone --at=28:34
node tools/playtest/platesAndPhrase.mjs <url> yard-small.png --save=<save.json> --device=small --at=28:34
node tools/playtest/platesAndPhrase.mjs <url> yard-desk.png --save=<save.json> --at=28:34
```

The driver logs each plate's place and scale: 1 before and 0.5 after on both
phones, 1 on both builds at the desk.
