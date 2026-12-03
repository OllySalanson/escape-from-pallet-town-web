# The first jump opens on NOT YET (first-hour playtest, 3 Dec 2026)

The first-hour playtest of 3 Dec 2026 (finding 5) tapped OK on through Oak's
lines at the rail. On the phone, the same taps carried on through the first
jump's question and dropped the player into their first raid before they had
read the three stakes boxes (SAFE, AT RISK, AT HOME). Only the first jump is
asked like this: every later one is the rim card. Now the question opens with
the cursor on NOT YET. A tap that was meant for Oak stays at the rail, and the
jump is one press up and OK.

| | Before | After |
|---|---|---|
| Desktop, 1280x800 | ![](before-desktop.png) | ![](after-desktop.png) |
| Phone (portrait) | ![](before-phone.png) | ![](after-phone.png) |

How they were made: a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`)
played by `tools/playtest/ai-player/act` (`--persona=first-hour-critic`, with
`EPTW_DEVICE=portrait` for the phone). Each picture starts from a new game,
takes Bulbasaur off the rail, plays Oak's lines and presses LOOK DOWN. The
desktop before is the playtest's own `d03-jump-card`. The phone before was made
the same way on a build of `main` without this change. The phone pictures are
shown at half size.

Pressing OK on the after picture leaves the player at the rail (`act` read
`SCENES: base` and the rim tile).
