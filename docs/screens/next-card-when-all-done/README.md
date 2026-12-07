# When everything is done, the card names the rail's job

Some saves have finished everything: every mission home, every landing walked, both gyms, the treasure dug up and every legend caught. The result screen showed those saves no next thing at all, even though the rail at THE RAID ARENA still deals the standing board's jobs. On the captain's call (7 Dec 2026), the card now names the job the rail offers, just as it does for a newer save: NEXT JOB, ANOTHER CASE, On the rail at the RAID ARENA.

| Before | After |
| --- | --- |
| ![Before: no next card on the stage](before-stage.png) | ![After: NEXT JOB, ANOTHER CASE](after-stage.png) |

Both pictures come from `node tools/playtest/resultShots.mjs <test-mode build url> <out dir> --save=all-done.json --only=escaped` (`escaped-stage.png`). The before picture was played on a build of `main` and the after picture on this change. `all-done.json` is `src/game/scenes/keeperVisits.jo.fixture.json` with the following changes:
- every mission errand completed, and all the cloud earned and lifted;
- both vale gyms beaten;
- every landing reached;
- the treasure chest opened;
- every vale legend owned;
- nine standing jobs banked.
