# The woods leave you alone

PINE HOLLOW is where mission 6's OLD AMBER lies. Two new phone players walked in, and each
had three fights running (22 Dec 2026). One of those was half a minute of one button
against a METAPOD that only used HARDEN, and that is where they put the phone down.

## The compass goes round

Both had drifted off the road, into the trees south of the wood. From there the compass
led straight through 50 squares of tall grass. From the road it had always led round.

From the same spot (white) to the same amber (gold), before on the left, after on the
right:

![The compass's walk, before and after](two-walks.png)

The way round is longer: 213 steps, not 87, about 19 seconds more. It is all road.

| Before | After |
| --- | --- |
| ![The needle points into the wood](compass-before.png) | ![The needle points back to the road](compass-after.png) |

On a big phone and a small one, before and after each:

![Both phones](phones.png)

Asked from that spot on 48 raids, 27 led through 20 squares of grass or more. Now 6 do,
and on those the amber lies in the grass itself. A step onto grass counts as four steps
now, and was three (`world/compassRoute.ts`). Already deep in the wood, it still leads on.

## One fight, then quiet

On a mission, any fight leaves the grass quiet for thirty steps of it
(`world/encounterCooldown.ts`, `MISSION_BREATHER`). The first fight comes as it always did.

## Nobody who only hardens

The METAPOD did not come out of the grass. It stood by the trail. It is a WEEDLE now, and
one KAKUNA there is a CATERPIE. Neither the METAPOD nor the KAKUNA could hit back.

| Before | After |
| --- | --- |
| ![METAPOD by the trail](trail-before.png) | ![WEEDLE by the trail](trail-after.png) |

Filmed with `tools/playtest/feel/clip.mjs --moment=woods` (`WHERE=drift` and
`WHERE=trail`). The map is the game's own drawing (`tools/mapcraft/world.mts`).
