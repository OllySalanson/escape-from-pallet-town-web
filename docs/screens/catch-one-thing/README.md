# After the first catch, one thing at a time

The tutorial rule-keeper pass (`docs/screens/tutorial-rule-keeper-missions/`, rule 3) counted three new things in two boxes straight after the first raid's catch, read while the raid clock ran:

- `OAK: Caught it! Now find JOY's MEDICINE BAG - follow the compass. Quick, a hunter heard that!` (17 words: the way, the compass and the hunter)
- when the partner was hurt, `OAK: CHARMANDER is worn out! Open your PACK (B) and give it a POTION before the next fight.`

The hunter does not need saying there. It comes a few steps later and announces itself with the sting, the red edge, its "!", Oak's wireless and its own line. So the catch now says only the way (`world/firstCatch.ts`), and the Potion, when it is owed, is the one new thing after it.

| Before | After |
|---|---|
| ![before](before-catch.png) | ![after](after-catch.png) |

`after-the-hunter-says-itself.png` is the next box in the same raid: the red edge is already up, and BLUE says who he is.

Made with `tools/playtest/ai-player/act` at 800x600, from a test-mode pixels build (`VITE_EPTW_TEST_MODE=pixels`): NEW GAME, the first raid, then straight to the PIDGEY and catch it. Before is `main` at `7ce2ab046`; after is this change.
