# A new save's second raid looks down on a short card

The first raid has no card: SPACE at the rail goes straight over. The second opened on the whole planner: LAND, FOR, SKY with its arrows, the raid clock, JUMP IN, TEAM with its padlocks, A WIPE TAKES, HUNTERS (a name, LEAD Lv 2-4 against YOURS Lv 5, four more faces and a row of pips), and PAYS. That's eleven things for someone who has jumped once. Now the second raid's card is LAND, FOR, TEAM and JUMP IN, with MORE beside JUMP IN for the rest. MORE opens the whole planner, and LESS folds it again. From the third raid the card is whole, as it always was, and a save that has already raided past this keeps it whole.

| Before (`main`), raid 2 | After, raid 2 | After, raid 2 with MORE pressed |
|---|---|---|
| ![](before.png) | ![](after-short.png) | ![](after-more.png) |

| After, raid 3 | After, raid 2 in a 740x400 window |
|---|---|
| ![](after-third-raid.png) | ![](after-small-window.png) |

All of these come from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds, at 1280x800 unless the table says otherwise. "Before" is a brand-new save on `main`, played through mission 1 to the rail for raid 2 (it says DUSK at 7AM because it was built before #1308). "After" is this change, from a save with mission 1 done, set to one raid begun for raid 2 and two for raid 3.
