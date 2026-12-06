# Each keeper says where in their own words

From mission 3 on, Oak walks you to whoever wants the next thing, and they ask in two lines: what's gone, then where it is. Seven of them said the second line the same way, "It's at THE PLACE.", and two of those added the same "Heavy, mind." that Brock says.

| Keeper | Before | After |
|---|---|---|
| Reader | It's at THE HERMIT'S GLADE. | He never brought it back from THE HERMIT'S GLADE. |
| Day-Care Man | It's at THE DROVERS' REST. Heavy, mind. | Somewhere by THE DROVERS' REST. It's a heavy one! |
| Angler | It's at THE ANGLERS' STAGE. | On the boards at THE ANGLERS' STAGE, last I saw. |
| Gardener | It's at THE KITCHEN GARDEN. | I left it by the beans at THE KITCHEN GARDEN. |
| Reception | It's up at THE GREY STONES. | He ran it all the way up to THE GREY STONES! |
| Attendant | It's at THE HONESTY BOX. | Last seen at THE HONESTY BOX, of all places! |
| Course Keeper | It's at THE LOST PICNIC. | She thinks it was at THE LOST PICNIC. |

Every line still names its place, as `errands.test.ts` requires.

| Before | After |
|---|---|
| ![](before-angler.png) | ![](after-angler.png) |
| ![](before-attendant.png) | ![](after-attendant.png) |
| ![](before-course-keeper.png) | ![](after-course-keeper.png) |

The pictures were taken with `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <dir> --mission=4` (and `=12`, `=13`) against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
