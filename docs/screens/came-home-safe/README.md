# What was at risk came home safe, said as a sentence

The first-missions hunt (6 Dec 2026): the report at the end of a first raid
said **3 Poké Balls and your Raid pack: at risk, and home safe.** - a list with
a label stuck on after a colon, the one line on the screen nobody would say
aloud. It is a sentence now: **3 Poké Balls and your Raid pack were at risk, and
came home safe.**, and one thing alone **was** (`escapeSummary` in
`src/game/run/extractionReport.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the real report at the end of a new save's first raid, from
`tools/playtest/firstRaid.mjs <url> <dir> --shots --catch --home
--window=1280x800` on a `VITE_EPTW_TEST_MODE=pixels` build of `main` (before)
and of this change (after). The two raids are different runs, so what came
home differs.
