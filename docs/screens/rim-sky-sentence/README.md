# The rim's SKY row says it in sentences

With the pointer on THE RIM's SKY row, its line opened in lower case, like a field in a form:

| | Before | After |
|---|---|---|
| The sky now | day, by your own clock. Dusk comes at 6 pm, full dark at 9 pm. | It's day by your own clock. Dusk comes at 6 pm, full dark at 9 pm. |
| A sky waited for | dusk: you wait on the rim for it. It costs 1:00 of the raid clock. | You'll wait on the rim for dusk, which costs 1:00 of the raid clock. |

Dawn, dusk and night are said the same way ("It's night by your own clock, until 5 am.").

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| ![](before-wait.png) | ![](after-wait.png) |

The pictures were taken with a one-off copy of `tools/playtest/menuShots.mjs --raid --window=1280x800`. It walks a new save to THE RIM, moves the pointer onto the SKY row, then clicks it to wait. The copy was not committed. The runs used `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The sky is the player's own clock, and 6 pm came between the two runs. So the before is a day sky, where the click waits for dusk, and the after is a dusk sky, where it waits for full dark.
