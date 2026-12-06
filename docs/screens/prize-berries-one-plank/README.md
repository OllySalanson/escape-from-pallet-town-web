# The held berries stand on one plank at 1024x768

THE PRIZE WINDOW's seven held berries stand on one plank (the cynic's row 27):
a small, short or shallow window draws a berry 46 units wide rather than 54 so
all seven fit. 1024x768 is none of those - its menus are `narrow`, 512x384 -
and at 54 the seventh berry stood alone on a plank of its own. A narrow screen
now draws them at 46 too, as 1920x1080 always has.

| | |
|---|---|
| `berries-1024x768-before-after.png` | The berries' shelf at 1024x768, before above and after below |
| `after-1366x768.png` | The prize window at 1366x768, after: one plank, as before |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/menusAudit.mjs <url> <out>
--window=1024x768 --fit --veteran --only=game-corner-prizes`, whose own check
said "the held berries stand on 2 planks" before and nothing after.
