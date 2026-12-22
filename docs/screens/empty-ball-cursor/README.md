# The menu never comes back on BALL x0

A new save's first raid, the first Pidgey. The third and last Poké Ball has just broken open.

| Before | After |
|---|---|
| ![The cursor on BALL x0](before.png) | ![The cursor on FIGHT, BALL x0 greyed beside it](after.png) |

Before, the menu came back on BALL, the command last chosen, though its stack was spent. Every SPACE after said "There are no POKé BALLS in the pack!" and came back to BALL x0 again. A friend who presses only SPACE was in a loop until they found the arrow keys.

After, a remembered command whose stack is spent (BALL x0, ITEM x0) gives the cursor to FIGHT. With a ball left the menu still comes back on BALL, so the next throw is one press.

## How these were made

`tools/playtest/ai-player/act start --persona=newcomer` at `EPTW_WINDOW=1280x720` on a test-mode build: NEW GAME, CHARMANDER, JUMP IN, walk to the Pidgey, then BALL and SPACE until all three have broken open (about one try in three with the Pidgey unhurt), then `act shot`.
