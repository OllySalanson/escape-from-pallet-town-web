# Oak says the bench line at the rail, by name

Before raid 2, at THE RAID ARENA's rail, a newcomer with one Pokémon going over and a catch at base is told once why to take it, then asked. The line belonged to THE MARSHAL, who isn't in the hall, so the box had nobody's name on it. It also told a player standing at base that their catch was "waiting at base". Now it's Oak's, by his name, because he's the one at the rail: "Take your new catch along too! With two, one faint won't end the raid."

| Before (`main`) | After | Then the question, as before |
|---|---|---|
| ![](before.png) | ![](after.png) | ![](after-the-question.png) |

All three come from one brand-new save played through mission 1 with `tools/playtest/ai-player/act` (`--persona=newcomer`, `EPTW_WINDOW=1280x800`). The save chose SQUIRTLE and caught a PIDGEY, then walked back to the rail. "Before" is from a pixels build of `main`. "After" is from a pixels build of this change, started from that run's save with `benchCatch` taken off `firstWordsHeard` so the rail says it again.
