# Out of time, the raid fades to black

The captain played a raid, stepped away, and came back to the clock at 0:00 with a hunter's challenge on screen. He beat the hunter and was told YOU GOT OUT - OUT AFTER THE CLOCK RAN OUT, though he had reached no exit. That was the last stand: when the fifteen ENRAGED seconds after 0:00 ran out, the raid ended in a fight with the nearest hunter, and winning it took the player out by the nearest open exit. His call, 16 Dec 2026: "fade to black if you don't make it ... keep this last stand mechanic in the code so we can swap to it after launch."

Now, when the fifteen seconds run out, the world fades to black with the clock still reading ENRAGED 0:00, and the lost raid's card comes up out of the black. What is lost is what any lost raid loses. The last stand is still in the code, switched off by `LAST_STAND_AT_TIME_UP` in `src/game/run/lastStand.ts`.

## 0:15, on a laptop

| Before: the hunter is brought to you | After: the world fades out |
|---|---|
| ![](before-last-stand.png) | ![](after-fading.png) |

| Before: you win the fight, and YOU GOT OUT | After: THE CLOCK RAN OUT |
|---|---|
| ![](before-result.png) | ![](after-result.png) |

## And on a phone

| Before | After: fading | After: the card |
|---|---|---|
| ![](before-phone-result.png) | ![](after-phone-fading.png) | ![](after-phone-result.png) |

## What still happens inside the fifteen seconds

The grace is unchanged. An ENRAGED hunter still comes for you, and catching you is still a fight. Win it, and whatever is left of the fifteen seconds is yours to run for an exit. Here AGATHA catches a player who stood still. They win, the seconds run out, and the raid fades to black.

![](caught-in-the-grace.png)

Oak's one-minute warning now says how it ends, in the same one box:

| Before | After |
|---|---|
| ![](oak-warning-before.png) | ![](oak-warning-after.png) |

Getting out inside the fifteen seconds is still a close call, now named the way the clock names them: OUT WITH THE HUNTERS ENRAGED, rather than OUT AFTER THE CLOCK RAN OUT.

## How these were made

`tools/playtest/timeUp.mjs` deployed a save four raids in to Millbrook, with a level-90 Bulbasaur that knows Vine Whip. It moved the clock on to eight seconds left and then stepped the frames by hand. Every fight on the way is won for the picture: before each turn the driver puts the foe at 1 HP and slowest speed, and the player at full HP. The pictures are of how the raid ends, not of the fight. `--last-moment` skips to the last third of a second of the grace, so nobody catches the player first. That run is the top two rows and the phone row. The run without it is the AGATHA picture. Each run used `VITE_EPTW_TEST_MODE=pixels` builds served from the build folder: `main` at `e98d61a51` for before, this change for after. The browser was the WSL Chromium from firstmate's `fm-browser.sh`, attached with `--port`. Window sizes were 1280x720 and `--phone=portrait`, a 412x915 Android.
