# A new game's pit floor, painted in the vale's worker

NEW GAME opens in THE RAID ARENA's hall, and the hall's first frame used to make three things for the pit:

- **The floor:** a round picture 1,024 pixels across.
- **The portal's cloud over it:** a field of how far each part of the floor lies from the cloud's edge.
- **The vale's ground under it:** every tile, for the gaps in the cloud to show.

On a phone at a quarter of a laptop's speed those were about 1.4 s of that one frame, while the screen stood still. They are the same for every new game but for the hour's light.

Now the worker that composes Greystone Vale while the title is up makes all three, when there is no save to continue (`world/prebuiltCompositions.ts` `prebuildPitFloor`). The hall takes each one only under the key it would have made it by:

- the floor by `pitFloorKey`, everything a floor is painted from;
- the cloud by `PitHeld.key`;
- the ground by `groundKey`, the map and its opened doors.

Anything else (another hour, another save, a worker that failed) is made on the page as before. NEW GAME waits for the floor as CONTINUE waits for the board, with the portal's cloud drifting on.

## The same floor

- **Tests:** `prebuiltFloor.test.ts` asks the worker's own modules for a new game's floor at day and at night. It takes it as the hall does for `gameBeforeChoosing()`'s game, and holds the floor, the cloud's field and the ground to what the page makes itself, byte for byte. None of it is taken at another hour, in another gate state or under another cloud.
- **In the browser:** NEW GAME at 390x844 on `main` and on this branch. The floor texture `arena-pit-floor-greystone-vale` hashes the same on both (FNV `c0ef7b08`). The screenshots differ only where the torches flicker and the stars twinkle.

![The hall at NEW GAME on this branch, 390x844](hall-new-game-390x844.png)

## Time

The one long frame after NEW GAME, 390x844 with the CPU slowed 4x, `main` at 0e3be0e0f and this branch back to back, two rounds:

| | `main` | this branch |
|---|---|---|
| the whole frame | 4.49 s, 4.41 s | 3.09 s, 2.61 s |
| the hall's view (`ArenaView`) | 2,413 ms, 2,554 ms | 1,115 ms, 979 ms |
| painting the floor | 930 ms, 1,006 ms | 0 ms |
| the portal's cloud | 346 ms, 338 ms | 38 ms, 32 ms |
| the vale's ground | 126 ms, 153 ms | 0 ms |

The 32 to 38 ms left of the cloud is working out which steps are still held, which the hall needs for the key.

## The cost

- **Download:** the worker carries the pit's painter and the wall map's picture. It grows from 253 KB gzipped to 274 KB, 21 KB more at boot.
- **Memory:** the floor, its cloud and its ground are about 5 MB, handed over rather than copied, and kept until the hall takes them.
- **No save only:** a device with a save does not ask for them.

## How it was made

A test-mode pixels build of `main` at 0e3be0e0f and of this branch, served by `vite preview`. A headless Chromium at 390x844, three device pixels to one, its CPU slowed 4x through CDP. The game is stepped up to the title, then tapped on NEW GAME. The frame is profiled, and each part's time is read off the profile through the build's source map.
