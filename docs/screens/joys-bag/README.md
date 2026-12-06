# JOY is JOY, from the rail to her road

The first-missions hunt (6 Dec 2026): one nurse was named three ways in a first
hour. At the rail Oak said **Nurse Joy's MEDICINE BAG is in MILLBROOK**, on the
raid **Joy's MEDICINE BAG**, on the ribbon **JOY'S MEDICINE BAG**, and at home
**JOY! CHARMANDER's had quite a day.** Now whose a thing is is said in a
person's capitals, as FireRed writes "BILL's PC": **JOY's MEDICINE BAG is in
MILLBROOK. Bring it home for her!**, **JOY's MEDICINE BAG - last seen in
MILLBROOK.**, and home, **Take it to JOY.** (`errandThingSaid` and
`giverCalled` in `src/game/hub/errands.ts`, `firstMissionLine` in
`src/game/base/bankMissions.ts`). The same holds for every favour's giver
(NED's TACKLE BOX, FENWICK's GOLD TEETH).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/firstRaid.mjs <url> <dir> --shots
--window=1280x800` (as #1323 has it, picturing each box at the rail) on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after).
