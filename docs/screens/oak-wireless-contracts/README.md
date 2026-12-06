# Oak's wireless talks the way Oak does

Oak contracts everywhere else on his wireless ("You got away!", "Caught it!"), but three of his lines read like a notice:

| When | Before | After |
|---|---|---|
| A shiny caught this raid | A shiny! It is only yours if you get home. | A shiny! It's only yours if you get home. |
| You're hiding from the hunter | You are hidden in here. Stay put! | You're hidden in here. Stay put! |
| The only way out is shut | The bike, east of you. It is shut for now! | The bike, east of you. It's shut for now! |

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures were taken with a one-off copy of `tools/playtest/firstRaid.mjs <url> <dir> --shots --catch`, not committed. It plays mission 1, then on the walk home after BLUE marks the caught PIDGEY shiny in the page and opens the wireless (O) on it. The runs used `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
