# The first hunter is seen whole when he comes

**When** BLUE comes in sight as the player lifts the thing they came for, **the player feels** the walk out turn into a getaway, **and tells a friend** "BLUE turned up right behind me the second I grabbed the bag".

## The problem

The 12 Dec 2026 usability test, Nia: the first hunter was half hidden. BLUE came in sight on the tile just north of one of Millbrook orchard's berry trees. A figure on the row in front is drawn over the one behind it, so the tree's crown covered his body and only his hair showed over it. His "!" was up for 0.8 s and then gone, while he stood waiting for the player's first step. A sparkling money bag and a picker calling "Berries! Help yourself!" got her attention instead (`img/f7-hidden.webp` in the report).

## The change

- **He never comes in sight where something is drawn over him.** `HunterPack.comeFor`'s in-sight tile now passes over any tile that `PackSight.covered` says is covered. `WorldScene.figureCoveredAt` counts a tile as covered when it has a crown, a brim or a lid over it or over the tile his head reaches into, or when anybody (a person, a Pokémon or a berry tree) stands on the row in front of it. He comes in sight on the nearest uncovered tile, by the same rule as before.
- **His "!" stays up while he waits.** A hunter that comes in sight holds still until the player's first step (`holdsTillYouMove`). His "!" now stays over his head for the whole of that wait, not just 0.8 s. It was already drawn above the canopy, so nothing covers it.

No new words, and no new lines for BLUE.

| Before (main at 2e00a6500) | After |
|---|---|
| ![](before-arrives.png) | ![](after-arrives.png) |
| He arrives on the tile behind the berry tree, right of centre. His "!" is up, but the crown covers him. | He arrives one tile down and one left, in the open, with his "!" up. |
| ![](before-waits.png) | ![](after-waits.png) |
| 2.5 s on, with the player still standing: the "!" is gone, and only his hair shows over the tree. | 2.5 s on: he and his "!" are both there until the player moves. |

Phone (portrait), 2.5 s on:

| Before | After |
|---|---|
| ![](before-phone-waits.png) | ![](after-phone-waits.png) |

## How it was made

`node tools/playtest/firstHunterSeen.mjs <pixels test-mode build url> <out> <name> [--phone=portrait] [--at=x,y]`, run on `VITE_EPTW_TEST_MODE=pixels` builds of main and of this branch, with the page's clock at midday. On main, the driver tries every walkable tile of the orchard and finds the first one from which the hunter would come in sight behind something. That was 107,177, which sent BLUE behind the berry tree at 115,180. On each build it then puts the player on 107,177 (`--at=107,177`), sends the hunter in sight with the lift's three-second head start, and takes a picture as he arrives and 2.5 s later. On this branch, from the same tile, he comes in sight at 114,180, with nobody in front of him.
