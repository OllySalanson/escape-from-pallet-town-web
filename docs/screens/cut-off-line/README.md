# A line of Oak's cut off is said again

Close the tab as Oak is telling you something in a raid, and the raid came back with nobody on the line. The veteran playtester of 22 Dec 2026 closed it on the first PIDGEY's nickname: the question was never asked again, JOY never said she had lost her MEDICINE BAG, mission 1's ribbon never came down, and the compass pointed at a first aid bag nobody had asked for. Now the raid says where it stands, and then goes on from the line that was cut off and no earlier.

| Before: CONTINUE after closing on "Give a nickname to PIDGEY?" | After: the question is asked again |
|---|---|
| ![](before.png) | ![](asked-again-after.png) |

| Then Oak and JOY say what the raid is for | And the mission's ribbon comes down |
|---|---|
| ![](oak-goes-on-after.png) | ![](ribbon-after.png) |

| Closed as BLUE walks up to the rail, before | After: he walks up again |
|---|---|
| ![](blue-before.png) | ![](blue-after.png) |

| Upright phone, 412x915, before | After | Small phone, 375x667, before | After |
|---|---|---|---|
| ![](phone-before.png) | ![](phone-after.png) | ![](small-phone-before.png) | ![](small-phone-after.png) |

What was cut off is written down with the raid (`src/game/run/cutOffTalk.ts`); BLUE's is a mark in the save (`src/game/base/rivalGoesFirst.ts`). The pictures are from

```
node tools/playtest/comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir> --catch --close-at=nickname --answer=no [--phone=portrait|small]
```

against `VITE_EPTW_TEST_MODE=pixels npx vite build --base=/` builds of `main` (before) and this change (after). BLUE's after is the newest: the rail's gate and TEAM PLANET's ship arrived in `main` in between.
