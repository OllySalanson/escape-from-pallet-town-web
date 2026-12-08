# Every first raid lays its ₽75 past Joy's bag

**The feeling:** Joy's bag is in the pack, the compass has swung to the ride, and a few steps the other way something glints. One more, or the ride? (`docs/screens/greed-past-the-bag/` built that moment.)

The first-hour tester sent three newcomers into it on 7 Dec 2026. It worked: the kid went for the ₽75 and got chased, the adult left it, the gamer took it and got away, and nobody was confused. But the moment was missing on 9 fresh saves in 40, two of the tester's own first three among them. So a quarter of first-timers never met the one choice raid 1 has.

On main, 306 of 400 fresh first raids lay the ₽75. The other 94 lay nothing, for one of four reasons:

- nothing in sight of the bag lies the wrong way from every way out;
- the ground's few seats for a stake were already taken by the raid's other pieces, and the fallback only asked whether the ground had seats, not whether a stake was laid;
- the bag lay on a tile a townsperson strolls across, which walled the walk from it;
- strollers on both sides of the bag in a lane shut it in.

This change lays it on all 400. `layStakePastTheThing` in `src/game/world/raidStake.ts` now:

- asks whether a stake was laid, not whether the ground had a seat for one (`runGeneration.ts`);
- never treats the bag's own tile as a wall, since the player stands on it to lift the bag;
- measures on the bare ground where figures shut the bag in, while still never seating the stake on a figure or in a trainer's watch;
- asks a little less, in order, where the first try has no tile (`PAST_THE_THING_TRIES`): past the landing dropped, then any distance the wrong way, then 3 to 14 steps the wrong way, then off the way home by 4 steps, then wherever in sight is furthest off the way home (`mostOffTheWay`).

The 306 raids main already laid are untouched, tile for tile. Of the 94 new ones, 84 lie the wrong way from every way out. The last 10 have nothing in sight that lies the wrong way, so they lie as far off the walk home as anything in sight does. The ₽75 is laid on its own random stream, so nothing else in any seed moves.

## Pictures

`four-raids.png`: four of the hard seeds (`guidedMission.test.ts` pins all seven), main on the left, this change on the right. Each crop is the bag's own sight box, 19 by 13 tiles, drawn from the vale's own tiles. The bag is the white square, the walk from it to the nearest open way out is green, and the ₽75 is gold.

| seed | main | this change |
|---|---|---|
| 465361024 | nothing | 8 steps east, across the sand road; picking it up adds 6 steps to the walk home |
| 613287549 | nothing | 7 steps, at the end of the jetty; adds 6 steps |
| 3162959683 | nothing | 11 steps north, above the bench; adds 6 steps |
| 417100055 | nothing | 11 steps south past the cottage, the wrong way from every way out |

"Adds" is the walk from the bag to the ₽75 and on to the nearest way out, less the walk from the bag straight out, measured on the bare ground.

## Numbers

400 fresh first raids (seeds from `mulberry32(1)`, so main and this change are asked the same raids):

| | main | this change |
|---|---|---|
| ₽75 laid | 306 | 400 |
| the wrong way from every way out | 306 | 390 |
| steps from the bag | 4 to 10, median 7 | 3 to 14, median 7 |
| ₽10 or ₽25 on the way | 0 | 0 |

## How they were made

From the repo root, on a commit of main and then on this change:

```
npx vite-node docs/screens/first-stake-always/measure.mts -- <dir>/main.json
npx vite-node docs/screens/first-stake-always/measure.mts -- <dir>/branch.json
npx vite-node docs/screens/first-stake-always/draw.mts -- <dir> docs/screens/first-stake-always/four-raids.png 465361024 613287549 3162959683 417100055
```

`measure.mts` runs `generateRunPlan` as the hub deploys a new save's first raid and writes where the bag and the stake lie. `draw.mts` crops `tools/tileset/mapPicture.mts`'s `drawWorldMap` around each bag and marks them. The walk home is read off `stepDistances` on the bare ground.
