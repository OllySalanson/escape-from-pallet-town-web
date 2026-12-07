# A gift you already have is swapped in the box's own words

Bring the captain his log while already holding HM01 (Bill sells it) and he gives you its worth in materials instead. The box said "You already have HM01 Cut, so the CAPTAIN gave you 1 Linen Roll and 1 Parts Crate instead.", the one mixed-case gift among the hand-overs, with "1" for "a". It now says "You already have HM01, so the CAPTAIN gave you a LINEN ROLL and a PARTS CRATE instead.", naming the disc as "You received HM01 from the CAPTAIN." does. The favours list keeps its own sentence case ("1 Linen Roll and 1 Parts Crate, as you already have HM01 Cut").

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with a one-off copy of `tools/playtest/harbourFavours.mjs` that puts HM01 in the vault before the log is handed over and photographs the swap line, against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
