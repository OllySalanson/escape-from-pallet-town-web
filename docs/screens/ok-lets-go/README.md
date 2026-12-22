# OK lets go, and OAK says two of what

Two new players on phones, 22 Dec 2026. Somebody tapping OK to be rid of what a person says was asking them again with the very next tap, and had no way to tell what was holding them.

What a minute of tapping OK brings up, counted by `tools/playtest/pressedAgain.mjs` on a laptop, a phone and a small phone, the same on all three:

| | Before | After | One press a moment later |
|---|---|---|---|
| On JOY's mat | 150 boxes, JOY's hello 50 times | 3 boxes: hello, "Shall I heal your Pokémon?", "all fit to raid" | JOY says hello again |
| In the harbour, the partner behind | 100 boxes | 1 box | the partner answers again |

After a minute of tapping in the harbour, the partner still at it before, and quiet after:

| Before | After |
|---|---|
| ![](partner-laptop-before.png) | ![](partner-laptop-after.png) |

"Bring two" was a riddle to somebody who had never played. Two what?

| | Before | After |
|---|---|---|
| Laptop | ![](oak-laptop-before.png) | ![](oak-laptop-after.png) |
| Phone | ![](oak-portrait-before.png) | ![](oak-portrait-after.png) |
| Small phone | ![](oak-small-before.png) | ![](oak-small-after.png) |

OAK's line is `tools/playtest/askedAtTheEdge.mjs --first`.
