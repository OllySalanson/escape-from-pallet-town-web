# The report's summary names a mission's thing as its ribbon does

Under **MISSION: JOY'S MEDICINE BAG** on the full report, the summary said
**You brought home Pidgey, a Potion, ₽32, a Super Potion and a Medicine bag.**:
the catalogue's sentence-case name, with an article, for the one thing every
other line calls JOY's MEDICINE BAG. Now a favour's thing in the summary (and
in "Had you gone down, you would have lost ...") is named by
`errandThingSaid`: **... JOY's MEDICINE BAG and a Linen roll.**
`describeStakes` in `src/game/run/extractionReport.ts`.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are `the-report` from `tools/playtest/firstRaid.mjs <url> <dir> --shots
--catch --window=1280x800` on `VITE_EPTW_TEST_MODE=pixels` builds of `main`
(before) and of this change (after); each raid picks up its own things on the
way. Pokémon in the report's prose stay as the prose says them everywhere else
("Pidgey"): capitals in this one list would have read "You lost PIDGEY ...
Charmeleon, your partner" in one sentence.
