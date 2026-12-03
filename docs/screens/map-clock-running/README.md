# THE MAP says CLOCK RUNNING (non-gamer playtest, 3 Dec 2026)

This is finding 9 of the non-gamer playtest of 3 Dec 2026. The pack and the
team say CLOCK STOPPED in their title bar, so a newcomer learns that a screen
over a raid stops the clock. THE MAP is the one screen over a raid that does
not stop it (the captain asked for that). It showed the time ticking down and
said nothing about it, so the time spent reading the map was lost without
warning. Now the map's clock pill says CLOCK RUNNING before the time
(`CLOCK_RUNNING` in `ui/pixelUi.ts`, beside `CLOCK_STOPPED`).

| | Before | After |
|---|---|---|
| Desktop, 1280x800 | ![](before-desktop.png) | ![](after-desktop.png) |
| Phone (portrait) | ![](before-phone.png) | ![](after-phone.png) |

The pictures come from test-mode builds (`VITE_EPTW_TEST_MODE=1 npx vite
build`) driven by `tools/playtest/ai-player/act`, on desktop at 1280x800 and
with `EPTW_DEVICE=portrait` for the phone. The before is a build without this
change. Each one starts from the first-hour playtest's own save after its
first raid, jumps in at Mill Square and opens THE MAP. The phone pictures are
at half size.
