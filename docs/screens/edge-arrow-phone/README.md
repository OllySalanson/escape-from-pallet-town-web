# The harbour's edge arrow on a phone held upright

An iPhone held upright (390 by 844). A save with a mission home and Oak's short walk still owed, taken up on CONTINUE: the red arrow at the screen's edge is the one thing saying where to go.

| Before | After |
|---|---|
| ![The arrow nine pixels wide, lost on the statue](before.png) | ![The arrow drawn twice over](after.png) |
| ![On the avenue, before](before-avenue.png) | ![On the avenue, after](after-avenue.png) |

On an upright phone the harbour is drawn twice over (`harbourZoom`), and the edge arrow was not: nine pixels wide beside a player thirty-two tall. It is now drawn as many times over as the world it points across, so it keeps the size beside the player that it has on a desktop. A desktop window, a phone on its side and THE RAID ARENA's hall are once over, and their arrow is what it was.

## How these were made

`EPTW_DEVICE=iphone tools/playtest/ai-player/act start --save=<a save with mission 8 home>`, then by finger: `act tap 195 277` (CONTINUE), `act tap 91 792 8` (eight frames on the pad's down arrow), `act shot`, `act tap 135 747 10` (right), `act shot`. The same steps on main and on this change.
