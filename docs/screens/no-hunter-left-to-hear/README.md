# No hunter is promised when there is none left to come

A new save's first raid sends one hunter, BLUE. He comes forty seconds in, or a few steps after the first PIDGEY is caught, whichever is first. Beaten, the rest of the pack goes home (`HunterPack.standDown`).

A keen player who looked round Mill Square met BLUE before the PIDGEY and beat him. Catching the PIDGEY after that, Oak said:

> OAK: Caught it! Now find JOY's MEDICINE BAG - follow the compass. Quick, a hunter heard that!

Nobody came, because nobody was left.

Now the hunter is said only while the catch is what sends him (`RunSession.stagedChaseCome` not yet set). A player who catches the PIDGEY first still hears "Quick, a hunter heard that!", and BLUE still comes.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are 1280x720 shots from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of this branch: a new game with SQUIRTLE, walked round the square until BLUE came, BLUE beaten, then the PIDGEY worn down and caught.
