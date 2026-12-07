# The dock worker names the ship and her bell as every box does

Mission 10's ask, from the DOCK WORKER, was "The S.S. Anne's BELL went in a squall and washed up ashore." Every other box names the ship THE S.S. ANNE (the pier's sign, the captain, the notice board, the spyglass), and what is carried home is the SHIP'S BELL. It is now "The S.S. ANNE lost her SHIP'S BELL in a squall. It washed ashore." The menus keep their own sentence case ("the S.S. Anne galley").

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=10` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
