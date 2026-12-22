# Missions 2 and 3 meet TEAM PLANET again

On the way to the key, the player overhears what the two who robbed the town are after. On the moor they hear that somebody sent them. They tell a friend "they want the whole planet, and there's a boss".

After mission 1 the player knows who took the bag. Nothing said why, or that there was anybody behind it.

**Mission 2.** The pair are stood a few steps out from MEOWTH'S HOARD, talking. Their words are up as soon as they are on the screen, so they are overheard rather than told. Then they see you and go. MEOWTH stays: the key is still won by beating it.

| Before | After |
|---|---|
| ![](mission-2-before.png) | ![](mission-2-after.png) |

**Mission 3.** The first has OAK's PARCEL up over their head and the other is beside them. They drop it and run.

| Before | After |
|---|---|
| ![](mission-3-before.png) | ![](mission-3-after.png) |

![](mission-3-run.png)

The parcel lies somewhere new every raid. One raid in eight that is a strip of tall grass with no clear ground by it, so they stand in the grass:

![](mission-3-grass.png)

| Phone, 412 x 915 | Mission 2 | Mission 3 |
|---|---|---|
| | ![](mission-2-phone.png) | ![](mission-3-phone.png) |

At home, whoever wants the thing says who has it:

| | Before | After |
|---|---|---|
| The POLICEMAN | A MEOWTH's been robbing THE BOLTHOLE! | TEAM PLANET's MEOWTH robbed THE BOLTHOLE! |
| OAK | My PARCEL's lost on HIGH MOOR. | HIGH MOOR! TEAM PLANET's got my PARCEL! |

As on mission 1 there is no box, no fight, no key to press and no stop, and it happens once a raid.

Taken by `tools/playtest/planetSighting.mjs --mission=2` and `--mission=3 --seed=3` (the grass is `--seed=7`) on `VITE_EPTW_TEST_MODE=pixels` builds of the branch before (before, `--before`) and of this change (after). Mission 2's phone picture is from the day before the first two raids went to 2:30.

**Not picked:** MEOWTH waiting for them to finish (a quick player could then have had the key without the fight); the boss in person here (heard of now, seen after mission 3).
