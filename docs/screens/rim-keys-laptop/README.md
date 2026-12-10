# The rim card's keys on a laptop

A 1366x768 laptop is the commonest screen a friend will play on, and its browser leaves the page about 1366x643 once the taskbar, tabs and address bar are taken. Under 720 pixels of height the stage draws the game at 2x (an 800x512 picture), and at 2x the rim card is always narrow (`data-rim-narrow`), which hid its keys line. On that card the arrows choose a landing and SPACE on a row is a bump, so with nothing saying ENTER JUMP IN, the first-session driver pressed SPACE 120 times at the second raid's rim and never jumped.

Now the keys stand at the right of the sentence, as on the wide card, whenever the card is played by keyboard. Only under the touch pad, which has buttons of its own, does a narrow card still give them up. The card is the same height at 1366x643 and at 800x600, the smallest window the screens are held to (`menusAudit.mjs --fit`): the sentence had a line of room under it.

| | Before | After |
|---|---|---|
| Second raid, 1366x643 | ![](second-raid-before.png) | ![](second-raid-after.png) |
| Mission 6, 1366x643 | ![](mid-game-before.png) | ![](mid-game-after.png) |

![The card's foot, before above and after below, at twice size](foot-close.png)

## How they were made

Test-mode pixels builds (`VITE_EPTW_TEST_MODE=pixels`) of `main` and of this branch, played in one browser window with a viewport of 1366x643:

- Second raid: `tools/playtest/firstRaid.mjs <url> <out> --window=1366x643 --shots --catch --home --again` from a new game, its `again-the-screen` frame. Before, its log reads "The second look down 87.5s 121 presses"; after, "4.4s 5 presses".
- Mission 6: the AI player (`tools/playtest/ai-player/act`, `EPTW_WINDOW=1366x643`) from a save home from mission 5, walked to THE RAID ARENA's rail and up to the card.
