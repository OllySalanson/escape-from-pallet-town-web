# Into JOY's Center on your own feet

**When** JOY says "Come with me!" and walks in through her door, **the player feels** they are going with her, **and tells a friend** "I took her bag back in and she fixed Charmander up".

## The problem

Home from raid 1, every line of the homecoming is the captain's script from 6 Dec 2026. Once JOY had said "Come with me!", the game walked the player in a step behind her and then up to her counter. That was six seconds of watching their own figure, with no key answering. Two fresh-eyes judges in a row, in rounds 4 and 5 of the first-session critic (9 Dec 2026), named the homecoming as where they would close the tab. Firstmate's call was pace only, with every beat and line kept.

## The change

The beats and the words are the same. When "Come with me!" closes, JOY walks in and Oak walks to where he waits, and the player has their feet back. The yard's chevron stands over her door. It is the same chevron that shows a newcomer the way to THE RAID ARENA, and that already stood over her door when nobody at base could fight. Inside, the chevron stands over the tile across the counter from her (`BEFORE_JOY`). Stepping onto it hands the bag over, and so does speaking to her from the mat. Out of her door with the bag still in hand, Oak is not waiting outside, and she takes the bag when spoken to.

| Before | After |
|---|---|
| ![](before-come-with-me.png) | ![](after-her-door.png) |
| "Come with me!", and then the game walks the player in behind her. | The box closes on the player's own feet, with the chevron bobbing over her door (the gold mark on the Center's sign). |
| ![](before-counter.png) | ![](after-counter.png) |
| Stood at her counter by the game, 6.3 seconds after "Come with me!". | Inside on the mat, the chevron over the tile across from her. |

## Timings

Game seconds, from `firstRaid.mjs`'s timeline, one play of each side:

| | Before | After |
|---|---|---|
| "Come with me!" to the bag handed over | 6.3s, no key answered | 5.8s and 6.1s (two plays), all of it walked by the player: 4 key presses to her door, 1 up to her counter |
| Home to the harbour | 17.4s, 3 presses | 17.1s, 3 presses |
| Oak's tour | 49.7s, 11 presses | 49.2s, 16 presses (the 5 more are the walk) |

The time is about the same, and that is the point: the six seconds are now walked rather than watched. Oak's escorts at the player's run pace and the first cloud lift over JOY's Center in about five seconds, the other two parts of the call, were already on main (#1631), so they are not changed here.

## How it was made

`tools/playtest/firstRaid.mjs --catch --try-the-ride --home --shots` on a test-mode build of each side. Before is main at cf4723b71, frames `home-said` at "Come with me!" and at the handover. After is this branch, frames `home-after-joy` and `home-up-to-her-counter`. The driver follows the chevron as a player does (`tools/playtest/followTheWay.mjs`), and so do `joyHandover.mjs`, `oakToJoy.mjs`, `harbourCloud.mjs` and `oaksTour.mjs`.
