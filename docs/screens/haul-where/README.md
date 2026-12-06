# The report's last line names who came home

The first-missions hunt (6 Dec 2026): the full report after a first raid ended
on **The things are in YOUR THINGS and the Pokémon on YOUR TEAM.** - "things"
twice and nobody once. Now it says **Your finds are in YOUR THINGS, and PIDGEY
is on YOUR TEAM.**, naming the Pokémon as the result's stage does ("PIDGEY is
waiting at base."), and **your new Pokémon are** for more than one
(`whereTheHaulIs` in `src/game/scenes/ExtractionScene.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the real report after a new save's first raid, from
`tools/playtest/firstRaid.mjs <url> <dir> --shots --catch --window=1280x800`
on a `VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after); they are different runs, so the haul differs.
