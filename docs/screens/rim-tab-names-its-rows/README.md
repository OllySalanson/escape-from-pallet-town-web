# The rim card's TAB names only the rows it draws

On an explorer run the rim card has no SKY row, but its keys line said
`TAB JOB, SKY` (before): the names were a fixed list, not the card's rows.
Now TAB names the rows below LAND as the card draws them, and is left out when
there are none (`HubScene.rimContent`). After: `TAB JOB`.

| Before | After |
|---|---|
| ![before](before.png) | ![after](after.png) |

Made at 1280x720 with `tools/playtest/ai-player/act` on a test-mode build:
EXPLORE, EXPLORE IT, the RAID ARENA's rim, SPACE.
