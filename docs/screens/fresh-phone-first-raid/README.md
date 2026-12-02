# The first raid on a phone: who is speaking, a Pidgey that waits, and BLUE who waits too

From the fresh-phone hunt (2 Dec 2026). The `before-` pictures are the hunt's.
The `after-` pictures were taken in the machine's headless Chromium
(`fm-browser.sh`), emulating a 390x844 phone at device pixel ratio 3 with real
touch events, on a new save against a `?testmode=pixels` build.

| Finding | Before | After |
| --- | --- | --- |
| 20. Oak's lines at the rail had no speaker, and BLUE's did | `before-rail-unnamed.png` | `after-rail-named.png`, `after-oak-named-after-blue.png`: `OAK: "..."`, as FireRed's "OAK: Hey! Wait!" |
| 21. The Pidgey to catch wandered, and the first OK at it missed | `before-pidgey.png`, `before-pidgey-first-ok.png` | `after-pidgey-marked.png`: it holds its tile under a bobbing `!`. `after-pidgey-one-ok.png`: one OK meets it |
| 2. BLUE arrived while a slow reader was still on Oak's after-catch words | `before-blue-arrives-reading.png` | His six steps start only once the last box closes (`firstCatch.ts`, `stagedChaseDue`). Proved by reading each box for 12 seconds: no hunter came |
| 3. Townsfolk boxed the player in with the clock running | - | A townsperson walked into steps aside (`npcIdle.ts`, `giveWay`). Pinned by `npcIdle.test.ts`, because the hunt's seed cannot be replayed |
