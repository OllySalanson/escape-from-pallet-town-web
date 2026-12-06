# The next mission's card names who it is for as every line does

The first-missions hunt (6 Dec 2026): home with mission 1's bag, the result's
NEXT MISSION card said **For the Policeman. It waits on the rail at the RAID
ARENA** - a sentence-case name beside the ribbon's capitals, and ARENA alone on
a second line. Now it says **For the POLICEMAN. Oak has it at the RAID ARENA.**
(`nextStepCard` and `giverInCapitals` in `src/game/hub/nextStep.ts`), and the
line wraps balanced (`text-wrap: balance` on `.moment-next-where`), so a longer
name never leaves a word alone on the line below.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/firstRaid.mjs <url> <dir> --shots --catch
--window=1280x800`, which now waits for the haul to stow and pictures the card
(`the-result-settled`), on a `VITE_EPTW_TEST_MODE=pixels` build of `main`
(before) and of this change (after).
