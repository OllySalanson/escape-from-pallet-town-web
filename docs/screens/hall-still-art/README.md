# THE RAID ARENA's stands and pit rings, loaded rather than painted

NEW GAME walks the player into THE RAID ARENA's hall, and the hall used to paint six pictures as it opened: the stands round it (1232x1384), and the pit's podium and four rings of steps (680x704 each). That is 3.6 million pixels, each worked out from the hall's ovals, arches and stone. They are the same for every save and every visit, and on a phone at a quarter of a laptop's speed (390x844, Chrome's CPU slowed 4x) they were about 2.6 seconds of NEW GAME's one long frame.

Now `scripts/draw-arena-still.mts` runs the same painters (`paintStands`, `paintPodium`, `paintTier`) and writes what they paint to six files under `public/assets/`. The boot loads them with every other picture (`BootScene`), and the hall stands them up (`arenaStillArt.ts`). The squares of each with anything in them, which the hall draws as a Blitter (`sparsePicture.ts`), come with them in `generated/arenaStillCells.ts`, because a picture loaded from a file has no canvas to read them off. Where a scene has not loaded a picture, the hall paints it as before.

`arenaStillArt.test.ts` holds each file to its painter, byte for byte, and its squares to `inkedCells`. A painter changed without the script run again fails it.

## The same hall

Every pixel of the six pictures is opaque or clear, so a loaded file is drawn exactly as the painted canvas was. The hall at NEW GAME on a 390x844 phone is pixel for pixel the hall on `main`, compared with the after shot of #1773 (`../pit-edge-known/`):

![The hall at NEW GAME, 390x844](hall-new-game-390x844.png)

## Time

One NEW GAME each at 390x844 with the CPU slowed 4x, profiled, the script in the hall's painters and in standing them up:

| | before | this branch |
|---|---|---|
| `arenaStands.ts` | 1,092 ms | 111 ms (the crowd and the banners, still painted) |
| `arenaHall.ts` (the ovals and stone the painters ask) | 1,306 ms | 380 ms |
| `arenaPit.ts` | 1,570 ms | 1,107 ms (the floor, still painted: it is the save's own vale) |
| `arenaView.ts`, `sparsePicture.ts`, `arenaStillArt.ts` | 264 ms | 333 ms |
| All of them | 4,232 ms | 1,931 ms |

"Before" is the profile of #1773's branch, whose hall code is `main`'s. The branch's run is on `main` with #1775 and #1776, the vale's own build made faster, and with them NEW GAME's one long frame is 10.1 s, from 15.4 s before the three.

## The cost

The six files are 203 KB, about 6% more on the boot's download: some 0.15 s on 4G, 0.5 s on slow 4G, while the bar is up. Against that, 2.6 s of a frozen frame on a phone, every NEW GAME and every CONTINUE into the hall.

## How it was made

A test-mode pixels build of `main` and of this branch, each with source maps, served by `vite preview`. One headless Chromium was set up as a 390x844 phone at device scale 3. The title was stepped to, then the loop let run live with the CPU slowed 4x and a profile taken across the tap on NEW GAME. Self time was summed by source file through each build's source maps. The hall shot was taken after the load, then downscaled 3 to 1.
