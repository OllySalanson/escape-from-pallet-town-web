# Who hunts, said as sentences

Pointing at HUNTERS on THE RIM's details, the help line was a form filled in: **Hunters: one a district, BLUE where you land: 2 Pokémon to your 2 · lead Lv 12 to your Lv 16 Abra**. It is sentences now, with the hunter as "they" (BLUE, LORELEI, AGATHA, LANCE and GIOVANNI aren't one gender): **A hunter keeps every district, BLUE the one where you land. They bring 2 Pokémon to your 2, led by a Lv 12 to your Lv 16 Abra.**

| When | Before | After |
|---|---|---|
| A raid alone | Hunters: one a district, BLUE where you land: ... | A hunter keeps every district, BLUE the one where you land. ... |
| A friend's room | Hunter: BLUE: ... | BLUE is hunting this raid. ... |
| The match | 2 Pokémon to your 2 · lead Lv 12 to your Lv 16 Abra | They bring 2 Pokémon to your 2, led by a Lv 12 to your Lv 16 Abra. |
| Nobody picked | one Pokémon for each of yours | They bring one Pokémon for each of yours. |
| A job that hurries them | · this job: 10s sooner, stronger | This job brings them 10s sooner and stronger. |
| GIOVANNI out | . And GIOVANNI keeps a district beside where you land: no easy hunter, lead Lv 13 to your Lv 12 | GIOVANNI keeps one beside it, and is no easy hunter: a Lv 13 lead to your Lv 12. |

"Lv 12" is kept on one line with a no-break space, as the first draft split it "Lv / 12".

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures come from a one-off copy of `tools/playtest/menuShots.mjs`, not committed. On THE RIM it opens DETAILS and moves the pointer onto HUNTERS (CDP `Input.dispatchMouseEvent`). It ran on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
