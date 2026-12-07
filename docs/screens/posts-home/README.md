# The last signpost says where to now

Touching the last of Oak's three signposts said "Signpost 3 found. That's all three." and stopped, while every other job's finishing line ends on where to go: "You've got the case! ...", "2 POKé BALLS left in the box. Now get home!". The last stop of a job with several stops now ends "That's all three! Now get home!". The stops before it still count down ("Two left.").

| Before | After |
|---|---|
| ![](before-last-post.png) | ![](after-last-post.png) |

Taken with `node tools/playtest/raid.mjs <url> --stepped --pixels --window=pixel --seed=7 --missions=14 --raids=15 --banked=0 --told=stakes --shot-dialogs --shot=<dir>/raid.png`; board round 0 with Oak's signposts explained deals Three posts. Before is a `VITE_EPTW_TEST_MODE=pixels` build of main this morning, after is this change.
