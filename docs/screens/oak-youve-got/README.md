# Oak says what you've got

From mission 3 on, Oak meets you at the rail with the mission's thing. He used to greet the thing by its label: "Splendid, NED'S TACKLE BOX!" and, for his own errand, "Splendid, OAK'S PARCEL!". Now he tells you what you've got, and his own parcel is his.

| Mission | Before | After |
|---|---|---|
| 3 | Splendid, OAK'S PARCEL! Come on, this way! | You've got my PARCEL! Come on, this way! |
| 5 | Splendid, NED'S TACKLE BOX! Come on, this way! | You've got NED'S TACKLE BOX! Come on, this way! |
| 13 | Splendid, the COIN CASE! Come on, this way! | You've got the COIN CASE! Come on, this way! |

| Before | After |
|---|---|
| ![](before-parcel.png) | ![](after-parcel.png) |
| ![](before-tackle.png) | ![](after-tackle.png) |

The pictures were taken with `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <dir> --mission=3` (and `--mission=5`) against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The before build predates #1483, which had already made the COIN CASE's "THE" a lower-case "the".
