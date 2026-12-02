# A new player can follow the compass

A fresh player's first four raids (the fresh-desktop hunt, 2 Dec 2026) went wrong in the same way each time: they did what the screen said, and the screen led them into a wipe. Every "before" here is a picture from that hunt. Every "after" was taken on this branch with a `?testmode=pixels` build in the WSL Chromium helper, at 1280x800.

## 1. The glitter is not shown to a team weaker than what is in it

| Before | After |
|---|---|
| ![Raid 2 ends in 39 seconds: a level 7 Farfetch'd in the glittering grass](1-before-raid2-wipe.png) | ![The glitter beside the path, shown to a level 20 team](1-after-shimmer-lv20.png) |

Before: in raid 2, a level-5 and level-2 team followed the compass onto the glittering patch. A level-7 Farfetch'd was in it, and the raid was lost 39 seconds in. After: `shimmerFor` keeps the patch out of the run plan unless the team's strongest Pokémon is at least its level. Two level-5 Charmander raids from Mill Square had no glitter (`plan.shimmer` was `null`). The same save at level 20 found it beside the path, holding a level-6 Mankey, as shown. The compass never walks onto it either way (`SHIMMER_STEP_COST`).

## 2. The compass walks the road round tall grass

| Before | After |
|---|---|
| ![Raid 4: twelve wild fights between the case and the exit](2-before-raid4-twelve-fights.png) | ![Front door to SMUGGLERS' PATH: red is the shortest walk, gold the compass's](2-after-smugglers-path.png) |

Red squares are the shortest walk, the one the compass used to point along. Gold squares are the walk it points along now. Both are drawn over the real vale at a camera zoom of 0.25. The squares were computed from `routeDistances` with the game's own step prices, the same way `compassRoute.greystoneVale.test.ts` computes them. From the vale's front door:

| Way out | Shortest walk | Compass walk |
|---|---|---|
| SMUGGLERS' PATH | 99 steps, 19 on tall grass | 99 steps, 0 on tall grass |
| MERE PATH | 105 steps, 27 on tall grass | 105 steps, 0 on tall grass |
| STAGE BOAT | 163 steps, 24 on tall grass | 163 steps, 0 on tall grass |
| FOX RUN | 230 steps, 58 on tall grass | 266 steps, 0 on tall grass |
| SERVICE GATE | 297 steps, 50 on tall grass | 305 steps, 1 on tall grass |

Most of the time the shortest walk waded through the grass even when an equally short road ran beside it. Across every way out on foot, the compass now steps on a tenth of the grass or less, and its walk is never a fifth longer. Where the grass is the only way through, it still goes through.

![Front door to MERE PATH](2-after-mere-path.png)

Close up at 1x, the gold walk threads the open lane between the grass beds:

![The gold walk between two beds of tall grass](2-after-mere-path-close.png)

## 3. Oak's landing line points at the compass

| Before | After |
|---|---|
| ![Oak says "in the west of the map" while the compass points south](3-before-compass-and-oak.png) | ![OAK: The compass points to the dispatch case. Only TAILRACE PATH gets it home!](3-after-landing-line.png) |

Before: Oak named a region ("in the west of the map") taken from the area's name, while the compass pointed south. After: Oak gives no heading of his own. He says the compass points to the job and names only the room it is in, when it is in one.

## 6. After a wipe, Oak at the rail sends the team to Joy

| Before | After |
|---|---|
| ![Oak repeats the tackle-box errand to a fainted team](6-before-oak-after-wipe.png) | ![OAK: They're all fainted! NURSE JOY will fix them - out the door, across the yard.](6-after-oak-after-wipe.png) |

The save for this shot is a wiped team with Joy's square already woken, as Sam's was. While the square is still under cloud, Oak revives the team himself, so this line only comes once Joy's Center is open.

## 7. The rim shows the whole pack and how strong it gets

| Before | After |
|---|---|
| ![AGATHA, LEAD Lv 3, "+1 PER DISTRICT"](7-before-rim-hunters.png) | ![AGATHA, LEAD Lv 2-4, and a row of the pack's other faces](7-after-rim-hunters.png) |

Before: the tile drew one hunter and "+1 PER DISTRICT", and BLUE came instead. (The after shot has DETAILS open, which since #1145 is how the rim card shows its tiles at 1280x800.) After: the rest of the pack is a row of faces, one for each district (`packFacesOn`). The lead's level is now the range it climbs through by 0:00, and the tile warns when the top of that range is at or above yours.

Also in the hunt's finding 7: at the rail BLUE takes Squirtle, but fights with Eevee. That is deliberate. His starter leads only his best team, which he brings once a raid's clock has run out (`docs/agents/harbour.md`), so it is left as it is.

## How these were made

Two scratch drivers, one for the rim and Oak after a wipe and one for the landing line, the walks and the glitter, were run against the pixels build (`VITE_EPTW_TEST_MODE=pixels npx vite build`, served statically), using `tools/playtest/deploy.mjs` (`deploy`, `walkIntoBase`, `openHallPanel`). The walk squares are a scratch Phaser graphics layer drawn over the world scene for the picture only.
