# BLUE says what staying late gets you in his own words

When BLUE catches a first raid before its clock runs out, he warns what his
best team is: it was **EEVEE's plenty for you. Stay past time, you'll meet
SQUIRTLE!** - "stay past time" is nobody's English, and the comma splice read
as a template. Now: **EEVEE's plenty for you. Stay till time's up and you'll
meet SQUIRTLE!**, in the words of the line he says when it comes ("Time's up,
loser! Now you get my best team."). `caughtLines` in `src/game/world/hunters.ts`.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both from `tools/playtest/firstRaid.mjs <url> <dir> --shots --catch
--window=1280x800` (the shot named `the-hunter-says`) on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after). Each raid's walk differs, so BLUE catches the player in a different
place.
