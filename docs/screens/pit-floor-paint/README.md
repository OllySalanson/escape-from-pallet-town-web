# The pit's floor, painted with less work a pixel

NEW GAME opens in THE RAID ARENA's hall, and its first frame paints the pit's floor: a round picture 1,024 pixels across, the vale under the portal's cloud. On a phone at a quarter of a laptop's speed that paint was 1.2 s of the one long frame after the tap. Most of it was spent on work that changes nothing in what is painted:

- `Math.hypot` for every pixel, to keep the floor round;
- `inkAtHour` unpacking the hour's three shares into names, which goes through the array's iterator, and making its rounding step afresh on every call;
- a new four-number pixel made for every pixel of solid cloud (`tornCloudInk`), then swept up after;
- the ground under the cloud, hazed and dithered, worked out for every pixel of cloud, though only a gap in it ever shows the ground;
- the cloud's field wrapped by two remainders a lookup, twice a pixel.

Now the floor is round by squares, which are exact in whole pixels. The hour's shares are read by index. A solid pixel of cloud is one of five made once (`SOLID_CLOUD`), the ground under solid cloud is never worked out, and the field wraps by its low bits.

## The same floor

- **In Node:** five floors, a new save's and a walked one's, held and open, at day, dusk and night, with and without the vale's ground picture. Every one hashes the same on `main` and on this branch, byte for byte.
- **In the browser:** NEW GAME at 390x844. The floor texture `arena-pit-floor-greystone-vale`, all 1024x1024 of it, hashes the same on both builds (FNV `c0ef7b08`). The screenshots differ only where the torches flicker and the stars twinkle, which a run stepped a different number of frames shows at another moment.
- **Tests:** a new one in `harbourCloudPaint.test.ts` holds the field's wrap to the remainder it replaced, on either side of nought and through fractions.

![The hall at NEW GAME on this branch, 390x844](hall-new-game-390x844.png)

## Time

The one long frame after NEW GAME, 390x844 with the CPU slowed 4x, `main` and this branch back to back, two rounds:

| | `main` | this branch |
|---|---|---|
| `paintPitFloor` | 997 ms, 898 ms | 733 ms, 593 ms |
| the whole frame | 4.44 s, 3.79 s | 4.15 s, 3.52 s |

The whole frame moves with how busy the machine was (load 5.7 to 10.3 over the four runs); the paint is read off the same profiles. An earlier pair, before the field's wrap, measured the paint at 1,192 ms and 1,259 ms on `main` and 922 ms and 939 ms here.

The same floor is painted wherever the hall is: coming home from a raid and walking in from the harbour, not only at NEW GAME.

## How it was made

A test-mode pixels build of `main` at 0f889b986 and of this branch (before its rebase onto two commits that touch none of these files), served by `vite preview`. A headless Chromium at 390x844, three device pixels to one, its CPU slowed 4x through CDP. The game is stepped up to the title, then tapped on NEW GAME. The frame is profiled, and `paintPitFloor`'s time is read off the profile through the build's source map.
