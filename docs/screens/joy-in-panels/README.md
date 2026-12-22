# Joy, without the title

#1326 made her JOY in every dialogue box. About a dozen panel and page strings still called her **Nurse Joy**, so a first hour still gave her two names. Some examples:

- the rail warning, "Nurse Joy can help."
- the hall's rim, "Nurse Joy can revive them, out of the door and across the yard."
- the result screen, "Nurse Joy must revive somebody before you can raid."
- the counter's summaries, the deploy refusals and Brock's workshop cards
- the Medicine Bag's description

Now they say **Joy**, which is how the panels name every keeper: "Oak keeps a starter kit", "Brock fits the Center". Lines that are speech say **JOY**, as every dialogue box does: Misty's "See JOY, then come back." and a vale local's night-hatch line.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `rim-all-fainted.png` from `node tools/playtest/firstHour2Fixes.mjs <url> <dir> --only=fainted`: a team all fainted, at THE RAID ARENA's rail. The before is a `VITE_EPTW_TEST_MODE=pixels` build of an earlier `main`, and the after is this change. The rim's DETAILS fold is `main`'s own change between the two builds.

`firstHour2Fixes.mjs` is gone (22 Dec 2026): `arenaHall.mjs` speaks to the marshal now.
