# The report says one of a thing as a sentence does

The first-missions hunt (6 Dec 2026): the full report after a first raid said
**You brought home Pidgey, 1 Potion, ₽32, 1 Medicine bag, 1 Radio valve and 1
Linen roll.** - a stock list, not a sentence. One of a thing is now said with
its article, as a sentence says it: **You brought home Pidgey, a Potion, ₽32, a
Mooring rope and a Medicine bag.** Two or more are still counted (3 Poké
Balls), and money is still summed. The same words name a loss, what the locker
kept and Oak's starter kit after a wipe (`describeStakes` in
`src/game/run/extractionReport.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the real report after a new save's first raid, from
`tools/playtest/firstRaid.mjs <url> <dir> --shots --catch --window=1280x800`
on a `VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after); they are different runs, so the haul differs.
