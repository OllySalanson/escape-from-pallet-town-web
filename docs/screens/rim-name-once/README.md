# The rim says where you land once

At THE RAID ARENA's rim, the card names the way in chosen (LAND: MILL SQUARE).
The hall also marks that way in on the pit below, with a sighting mark and a
name plate. When there is room beside the card, the portal comes up over the
hall and marks it again on its own floor.

On a 360x740 phone the card covers the pit and the portal has no room. The
hall's mark and its MILL SQUARE plate peeked out at the card's left edge, so
the name was said twice: in the card, and cut off behind it. When the portal
was up, the hall's mark went on showing faintly under the portal's dim too.

Now the hall marks the way in only where neither the portal nor the card does
(`hallMarksTheWayIn` in `src/game/base/arenaRim.ts`). `BaseScene` hands
`ArenaView` whether the portal is up and where the card stands over the hall.
On a desktop window the portal's own plate and mark are unchanged.

| Before, 360x740 | After, 360x740 | After, 1280x800 |
| --- | --- | --- |
| ![Before](before-360x740.png) | ![After](after-360x740.png) | ![Desktop](after-desktop-1280x800.png) |

Made on a `VITE_EPTW_TEST_MODE=pixels` build (`--base=/`) with
`raid.mjs --testmode --stepped --taps --missions=6 --raids=3` (`--phone=narrow`
for the phone, `--window=1280x800` for the desktop). The screenshot was taken
on the rim card by a temporary line in `jumpIn`.
