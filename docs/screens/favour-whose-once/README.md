# A favour says whose it is once

The favours list (O) named a new game's first mission's giver twice, two ways,
on one row: **JOY'S MEDICINE BAG for Nurse Joy**. A row whose name already says
whose the thing is (JOY'S MEDICINE BAG, OAK'S PARCEL, BROCK'S CRATE, NED'S
TACKLE BOX: eight of the fourteen missions) drops the "for"; one that does not
(THE BOLTHOLE KEY for the Policeman, THE FEED SACK for the Day-Care Man) keeps
it. `saysWhose` in `src/game/hub/favourList.ts`.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both from `tools/playtest/missionWords.mjs <url> <dir>` (`after-favours.png`)
on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change
(after).
