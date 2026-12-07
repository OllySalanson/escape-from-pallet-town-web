# The vale's trainers talk in contractions

Eight lines from Greystone Vale's trainers read like print rather than speech, and `npm run vale` (the repo's AI-feel check) flagged each of them:

| Who | Before | After |
|---|---|---|
| GRUNT, the cove's cargo | They are all full of sand anyway! | They're all full of sand anyway! |
| CARTER MAGS | You are about to not see my Pokémon! | You're about to not see my Pokémon! |
| WRECKER TOBIN | That is to help the ships. | That's to help the ships. |
| WRECKER TOBIN, beaten | Most ships do not. | Most ships don't. |
| Koga's hall | now you are poisoned! | now you're poisoned! |
| Koga's hall | Hit what you cannot see! | Hit what you can't see! |
| Koga's hall, beaten | Something that cannot be touched | Something that can't be touched |
| the lantern wrecker, beaten | There is always another cliff. | There's always another cliff. |

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with a scratch copy of `tools/playtest/raid.mjs` that photographs a trainer's challenge prompt before answering it, on a save with Misty beaten (her quarter's landings open only then), landing at COVE STEPS and challenging WRECKER TOBIN from 101,298, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). The bird over the after is that raid's legendary bird crossing, which comes one raid in three and is not this change.
