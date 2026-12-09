# Mission 2 is a run for the ride

**When** THE BOLTHOLE KEY comes out of MEOWTH'S HOARD, **the player feels** the hunt is on and legs it for the bike, **and tells a friend** "I had the key and LORELEI was right behind me the whole way down the road".

## The problem (round 3 of the first-session critic)

Taking the key from the hoard is meant to be heard, as taking Joy's bag is on mission 1. The lift sends a hunter from out of sight, behind the player, with a "!" and a two-second head start, so going straight for the ride gets away and stopping is a fight.

On mission 2 it never got a run. MEOWTH'S HOARD shuts for two boxes, the find and Oak's call of the ride, then opens again on its furniture once they are read. In the one frame between the boxes and the search, neither was on screen, and the hunter was sent then. LORELEI stood her "!" and her head start out while the player chose a cushion, then walked the rest of the way. As the hoard shut she was standing on the tile below the player. The mission ended in a fight on the spot (31 seconds of TACKLE against SHELLDER in round 3), and the walk out was a stroll afterwards.

## The change

A search that has shut for a box and is about to open again on what is left now counts as still open (`WorldScene.searchReopensUnderfoot`). The hunter is sent once the player shuts the hoard by walking away or by taking the last thing in it.

| | The hoard shuts | On the run |
|---|---|---|
| Before | ![](before-hoard-shut.png) LORELEI is on the tile below. Her lines and the fight follow at once. | - |
| After | ![](after-hoard-shut.png) Nobody is near. LORELEI comes 17 steps back, behind the player. | ![](after-on-the-run.png) Heading for WESTWARD ROAD, with LORELEI (red hair, bottom right) on their tail. |

## Measured

`tools/playtest/keyRaid.mjs` on a test-mode build of each side (before: main at e8327b545; after: this branch on cf7e9596e), with one probe line per straight run of the walk out giving the lead hunter's walking gap:

- **Before:** gap 1 the moment the hoard shut. Caught at once, before the first step.
- **After:** the gap went 17, 14, 13, 11 over the first four runs, because the driver waits a quarter of a second before each turn. Then came a 59-tile straight at the same pace, so the gap held. A "You found ₽30!" box on the road stopped the player 11 tiles short of the ride, and LORELEI caught them while it was read. Walking straight past it gets away. Stopping is a fight.

## Benchmarks

- **Hitman's exit:** once the job is done, the walk to the exit is the second act.
- **Resident Evil 2's Mr. X:** the footsteps start, and the player decides to run or to hide.
- **Escape from Tarkov's extract:** the loot is only yours once you are out, and a stop for one more thing is the gamble.

## Rejected

- **Keep THE CROSSING's pack home until the lift, as mission 1 does.** I tried this first. It changed nothing, because the hunter the lift sends was the one on top of the player. It would also have taken the danger out of the walk to the hoard.
- **A longer head start.** The head start was spent inside the search, so any length runs out while a cushion is chosen.
- **A nearer ride.** SMUGGLERS' PATH, GOAT TRACK and DEER GAP are all closer to the hoard than WESTWARD ROAD, but they lie under the next banks of cloud. Opening one is a change to the vale's shape, not to the chase.
