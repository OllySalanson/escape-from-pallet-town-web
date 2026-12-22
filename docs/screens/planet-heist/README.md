# The first thing a new game sees: TEAM PLANET getting away with the town

When a new game opens, the player sees who did it, what they took and where they went, before Oak has said a word - and tells a friend "these two muppets nicked the whole town and jumped down a hole".

Ten fresh players in two tests, and one who had finished four missions, could not say who the baddies were, what had been lost or why anybody jumps into the pit (22 Dec 2026). Nothing had ever shown them.

| | Before | After |
|---|---|---|
| The first look down | ![](first-look-before.png) | ![](first-look-after.png) |
| The rail | ![](rail-before.png) | ![](rail-after.png) |
| Your turn | ![](look-down-before.png) | ![](look-down-after.png) |

And over the rail they go, while Oak says who they are:

![](over-the-rail.png)

Home from the first raid, OAK says whose the cloud over the town is. He used to say it at THE RAID ARENA's door, with no cloud in sight; now he says it at the cloud's own edge, a beat before the first of it rolls off JOY's Center:

| Before | After |
|---|---|
| ![](cloud-before.png) | ![](cloud-after.png) |

| | Before | After |
|---|---|---|
| Phone, 412 x 915 | ![](phone-tall-before.png) | ![](phone-tall-after.png) |
| Phone, 375 x 667 | ![](phone-small-before.png) | ![](phone-small-after.png) |

- **Who:** TEAM PLANET. A black dome of a hat with a tipped gold ring, which is a planet from across a room, and one big gold P.
- **What they took:** it is on the ship's ring, going round: JOY's bag, the BOLTHOLE's key, OAK's parcel, BROCK's crate, a ball and the ship's bell. The first four are what the first four missions bring home.
- **Where they went:** down the pit, and the ship hangs there, right under the player's nose, until the first jump goes after it.

No press, no box and no second is added. It plays over the second's look down that was there already, and the pair go while Oak's box is typing. BLUE now sets off up the hall while the box about your partner is up, rather than after it, so the way to the first raid is shorter than it was: 18.4 seconds from the title to walking in the raid, and 19.1 before (`tools/playtest/firstRaid.mjs`, the same driver on both builds).

Reduced motion sees the ship at rest and no jumping about.

Taken by `tools/playtest/planetHeist.mjs` and `tools/playtest/firstRaid.mjs --shots` on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). The art is `scripts/draw-team-planet.mjs`.

The gate through the rail (`docs/screens/rail-gate/`) came in while this was being checked, so the after pictures of the rail have it and the before ones, and the pair under "Your turn", do not. It is shut until a partner is chosen, so the pair hop the fence either side of it, and the ship hangs over it.

**Not picked:** the pair saying a line of their own at the rail (a second box before the player has moved, and Oak's names them anyway); a film first (it is being made, and this has to stand without it, for anybody who skips it); the ship leaving for good once it is down (then the pit is a hole again, and nobody knows why they are jumping).
