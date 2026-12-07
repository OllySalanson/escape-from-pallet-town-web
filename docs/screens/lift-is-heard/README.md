# Lifting a mission's thing is heard

Both of a new save's first raids were a calm walk out with the thing in hand:
1:07 and 1:14 of a five-minute clock, and the only hunter of the first raid was
a fight half way to the bag, sent by the catch. The raid's climax was the walk
home, and nothing was in it (first-session critic, round 1, 7 Dec 2026).

Now picking up a held mission's thing (missions 1 and 2) is heard, as taking a
stake is. Once the find and Oak's call of the ride are read, a hunter is sent
for the player from out of sight on the far side of the ways out. It stands a
two-second head start before it runs (`LIFT_CHASE_HEAD_START_MS`), so a player
who goes straight for the ride gets away and one who dawdles is caught. On the
first raid nobody else is on the map before the find, so this is the first
hunter a newcomer meets.

| Before (main) | After |
| --- | --- |
| ![The boxes after the find close, and nothing happens](before-after-the-find.png) | ![The boxes close: the stands GASP, the edges go red and the sting plays](after-the-find-is-heard.png) |
| The find's boxes are shut: a quiet street, and a walk to the ride. | The same moment: the stands GASP, the edges go red, and the sting plays. |
| | ![Three seconds later BLUE comes round the house](after-blue-comes-round.png) |
| | A player still standing there three seconds later sees BLUE come round the house. |

Played on the branch as a newcomer would play it, on desktop at 1280x720:

- Going straight for the ride, 11 steps away: out, with the hunter never seen.
- Three seconds of standing still after the boxes: caught 2 steps on. Beat
  BLUE's EEVEE with SCRATCH, then walked 31 steps to the ride.
- Without the head start, about a second of standing still was enough to be
  caught 3 steps from the find. That is why the head start is there.

## How it was made

A `VITE_EPTW_TEST_MODE=pixels` build of main (before) and of the branch (after),
driven by `tools/playtest/ai-player/act` with a fresh save. Each run went from
NEW GAME to JUMP IN, caught the PIDGEY and walked the compass to JOY's MEDICINE
BAG. The pictures are `act shot` taken after both find boxes closed, and again
one `act wait 1` later. The before frame comes from a different seed's Millbrook,
because the run is not seeded.
