# Joy says Pokémon as the rest of the game does

Mission 1 home, Joy heals the team at her counter in FireRed's own words, "We've restored your POKéMON to full health.", and two boxes later says "A Pokémon holding them heals every turn." The game's prose spells it Pokémon (about 980 times, against capitals kept for names such as POKéMON CENTER and POKéMON JUMP). FireRed's words stay; the spelling is the house's.

| Before | After | Two boxes later (unchanged) |
|---|---|---|
| ![](before.png) | ![](after.png) | ![](next.png) |

The pictures were taken with `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <dir> --mission=1` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after); the after run passed every check, `oaksTour.mjs`, `oakToJoy.mjs` and `veteranHome.mjs` pinning the new spelling.

With a team of two (the first raid's PIDGEY caught), Joy has no one partner to name, and five lines of Oak's and Joy's walk fell back on "your POKéMON" (`BaseScene`): "Now, I'll take your POKéMON for a few seconds." They say "your Pokémon" too.

| Before | After |
|---|---|
| ![](before-two.png) | ![](after-two.png) |

Those two were taken with `node tools/playtest/firstRaid.mjs <url> <dir> --shots --catch --home`, before and after the fallback changed.
