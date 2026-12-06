# Everything Oak says at the rail is said in his name

The first-missions hunt (6 Dec 2026), from the missions tester: after #1300
named Oak's lines at THE RAID ARENA's rail, four were still said bare there -
bringing round a team that came home with nobody standing while JOY's is under
the cloud (**They gave it everything! Here, let me see to them...**), waiting
for his lab, "That can wait" before a partner is chosen, and the reminder of the
mission in hand. Each is `OAK: "..."` now, as the rest of the rail is
(`OAK_BROUGHT_THEM_ROUND`, `OAK_WAITS_FOR_HIS_LAB`, `OAK_THAT_CAN_WAIT` in
`src/game/base/starterTable.ts`; the reminder in `src/game/base/rooms.ts`). In
his own lab, where nobody else talks, he is still unnamed.

| Before | After |
|---|---|
| ![](before-revive.png) | ![](after-revive.png) |
| ![](before-reminder.png) | ![](after-reminder.png) |

The revive was pictured with a one-off driver (a raid out, then the save's team
all fainted and the harbour's cloud put back before Enter); the reminder with
`tools/playtest/missionWords.mjs <url> <dir> [--before]`. Both on
`VITE_EPTW_TEST_MODE=pixels` builds of `main` (before; the reminder's before is
from just before #1326 named JOY in capitals) and of this change (after).
