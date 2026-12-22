# Oak's short walk, come back to after a reload

From the third mission on, Oak walks the player from THE RAID ARENA's door to the keeper whose thing came home, and ESC lets them go their own way. A save taken during that walk and come back to with CONTINUE used to forget it: the yard woke the keeper's piece of the cloud where the player stood, with no Oak, no chevron, and the thing never handed over. Seen by the look worker after mission 9 (the READER and MAUD'S LIBRARY BOOK) on main `ab05beb3f`.

Now CONTINUE finds Oak waiting beside the keeper, the yard's chevron over the player's spot (shown at the screen's edge while it is off screen), and ESC still theirs. Walking there hands the book over, and the rest of the beat plays as it does straight from the hall.

| Before (main `0f889b986`) | After |
|---|---|
| ![After CONTINUE on main: the READER's piece wakes round her, no Oak, no mark](before-continue.png) | ![After CONTINUE: the chevron at the screen's edge points to the READER, ESC YOUR OWN WAY](after-continue.png) |

Walked on to her, the book is handed over with Oak beside them:

![You handed over the LIBRARY BOOK](after-handed-over.png)

## How these were made

Both at 1280x720, from test-mode builds (`VITE_EPTW_TEST_MODE=pixels`) of main and of this branch, by the same driver:

```
node tools/playtest/oaksTour.mjs <build url> <out dir> --mission=9 --reload --window=1280x720
```

`--reload` walks out of the hall with Oak, reloads the page and presses CONTINUE, then checks the cloud is still owed, Oak is waiting with the walk's ESC kept, and the chevron is over the keeper's spot. On main 8 of its checks fail; on this branch every check passes.
