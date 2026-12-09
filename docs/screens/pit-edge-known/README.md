# The pit floor's cloud edge, made only round the ground walked

NEW GAME paints the hall's pit floor: the vale, with cloud over everything not yet walked, its edge curved round the walked ground (`cloudEdge.ts`). The curve is read from a field of distances to the cloud, blurred, and the floor made that field over all 1024x1024 of its pixels, a million cells, twice over and blurred six times. The field is only ever read on walked ground. A new save has walked almost none, so nearly all of it was thrown away.

Now the field is made over the walked ground and 16 pixels round it, cut to the floor (`arenaPit.ts` `knownEdgeField`). There it reads exactly what the whole field reads: the nearest cloud to any walked pixel is never further than the cloud just past the walked ground, and no blur reaches in from the margin's edge. With nothing walked it is not made at all.

## Before and after

The hall straight after NEW GAME at 390x844, before (`main`) and after:

![The hall after NEW GAME, before](hall-new-game-before-390x844.png) ![The hall after NEW GAME, after](hall-new-game-after-390x844.png)

The pit floor's texture saved from each is the same file, byte for byte (`cmp`). The two screenshots differ only where the hall's torches flicker and the pit's sparkles are, which were in another frame of their animation (magenta here):

![Where the two screenshots differ](hall-new-game-difference.png)

`arenaPit.test.ts` reads the field on every pixel the painter reads it on and requires the cut field to give exactly what the whole field gives. It tries a new save's one patch, one tile, lumps of walked ground over an odd-width map that sits half a pixel in, a small map drawn large, and a map walked out to every edge. With a margin of 3 instead of 16, all five fail.

## What it saves

NEW GAME on a 390x844 phone with Chrome's CPU throttled 4x (a mid-range phone), profiled through the build's source maps:

| | Before (`main`) | After |
|---|---|---|
| Painting the pit floor (`paintFloorFor`) | 2,975 ms | 1,907 ms |

NEW GAME's one long frame was 15.6 seconds at 4x before and still about 14.5 after. This is the first piece of it. The vale's compose (4.8 s), the hall's stands, tiers and podium (2.1 s) and the rest are the others.

## How it was made

A test-mode pixels build of each (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --sourcemap`) served by `vite preview`, and one headless Chromium as a 390x844 phone at device scale 3. A fresh page, NEW GAME tapped, stepped to Oak's "Pick a partner". Then the floor texture was saved (`textures.get('arena-pit-floor-greystone-vale').getSourceImage().toDataURL()`) and a screenshot taken, downscaled 3 to 1. The profile is NEW GAME tapped live at CPU 4x on the same pages.
