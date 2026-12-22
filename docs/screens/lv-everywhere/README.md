# A level is Lv on the result screen too

`pokemon/levelText.ts` makes a level "Lv 8" everywhere, one way, after the cynic's menu teardown found four spellings on one screen. The result screen still had a second one. Its Pokémon rows read "Level 2 · 7/13 HP" (through `conditionLine`, which the hub and the teach screen share). Its experience rows read "Level 5 to 6", with a "LEVEL 6" tag, and "Level 2 · 9 XP to Lv 3", both spellings in one line. Its AT STAKE pane names two of a kind "PIDGEY Lv 6". Now every level on it is `levelText`: "Lv 2 · 7/13 HP", "Lv 5 to Lv 6", "Lv 2 · 9 XP to Lv 3". The tag is "Lv 6", kept out of the capitals by `.px-level` as a level is everywhere else. the starter-swap offer (swap your one Pokémon for another starter) says "(Lv 8)" too, and the starter picker's unused `starterLoadoutSummary`, the last "Level 5 ·" in the code, is gone.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are one report, a first raid home with CHARMANDER levelled to Lv 6 and a PIDGEY caught, opened as the full report at 1280x1000 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
