# Oak out of the lane, and the arrow out from under the bubble

**When** Oak walks the player to a keeper, **the player feels** they walked straight to the arrow with Oak beside them, **and tells a friend** "Oak took me to the DOCK WORKER", not "Oak kept getting in my way".

## The problem

A phone run of missions 8 to 14 on main (10 Dec 2026) found two things on Oak's walks to a keeper.

- **Oak in the lane.** On 5 of the last 6 hand-overs (missions 7, 11, 12, 13 and 14), walking straight to the floor arrow stopped 1 to 3 tiles short against Oak. `planEscort` lines the player, the partner and Oak up before the keeper, and where the keeper is faced from the side, or the row beside them is walled, that line runs back along the row the player walks in on. Oak, who sets off nearer, got to his place in it first and stood in their way.
- **The arrow under the bubble.** Where a keeper is spoken to from the tile above them (the DOCK WORKER, the ATTENDANT), the floor arrow on that tile was drawn wholly under the keeper's thought bubble, so the spot to stand on could not be seen.

Both show on main at 1280x720 in mission 11, every time it is played: `oaksTour.mjs --mission=11` stops at (23,42) with Oak on (24,42), the next tile, and the arrow on (26,42) is under the DOCK WORKER's bell.

## The change

- **Oak waits off their way in, and steps into his place once they are on the spot** (`oakStandsAside` in `base/oakEscort.ts`). Where his place in the line is on a straight way in (a shortest walk in as few runs as there are, `waysIn`), he walks instead to the nearest tile off every such way, no more than `OAK_WAITS_OFF` (3) steps from his place, and off every way in at all where one is as near. When the player is on the spot he steps into his place, and the hand-over goes on once he is there (`thereWithOak`). Coming back from a room mid-walk, or a reload, he is waiting there too (`oakWaitsThere`). Where every near tile is on some straight way, as in a two-row corridor to the keeper (mission 7's), he waits off the straightest walk from where they stand, the way they face.
- **A thought bubble fades while the floor arrow is under it** (`clearThoughtsOffThePlayer`), as it already did while the player was. The bubble shows again once the arrow goes.

| Before (main) | After |
|---|---|
| ![](before-dock-worker.png) | ![](after-dock-worker.png) |
| Mission 11, the DOCK WORKER: stopped one tile short with Oak in the next tile, his place in the line. The bell bubble covers the spot, where the arrow is. | Two steps short: Oak waits a tile below the row, the bell has faded, and the white arrow is on the spot above the DOCK WORKER. |
| ![](before-mission-12.png) | ![](after-mission-12.png) |
| Mission 12, THE BATTLE ARENA's keeper: Oak makes for his place in the row the player walks in on. At 1280x720 the player was ahead of him this time; on the phone he got there first. | Oak waits a tile below the row, and steps up into his place once the player is on the spot. |
| ![](before-attendant.png) | ![](after-attendant.png) |
| Walked on to the ATTENDANT, spoken to from above: her COIN CASE bubble is where the arrow is. | Her bubble fades while the arrow is under it, and the arrow shows on the spot. |

## Measured

`tools/playtest/oaksTour.mjs` now fails a walk stopped short against Oak, and a floor arrow under a thought bubble from the frame it is on the screen (`followTheWay.mjs` reports each stop). At 1280x720, main at ab58db9e8 against this branch at dd786c0f2:

| Mission | Main | This branch |
|---|---|---|
| 11 (the DOCK WORKER, then on to THE BATTLE ARENA's keeper) | stopped short against Oak, both times played; the arrow under the bell | no stops; the arrow clear |
| 12 (THE BATTLE ARENA's keeper, then on to the ATTENDANT) | no stop at this window; the arrow under the COIN CASE | no stops; the arrow clear |
| 13, 14 and 7 | not played | no stops; the arrow clear (asked before each run of keys, the check's first form) |
| 1 (the first homecoming: JOY, then the POLICEMAN) | not played | no stops; the arrow clear (the same); every tour check passes |

`oakEscort.test.ts` plans every keeper's walk on the shipped harbour, out of THE RAID ARENA and on from the last keeper, and asks that the tile Oak waits on leaves the player's straightest walk in exactly as long and as straight as with him nowhere, and that at the pier, THE BATTLE ARENA, THE GAME CORNER and THE PROMENADE (missions 11 to 14) he is off every straight way in.

## How these were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels`) of each side, served with `python3 -m http.server`, and `node tools/playtest/oaksTour.mjs <url> <out> --mission=11 --window=1280x720` (and `--mission=12`). Each picture is the driver's own frame: `oak-in-the-lane` where a walk is stopped short against him, `two-steps-short` two steps from the spot.
