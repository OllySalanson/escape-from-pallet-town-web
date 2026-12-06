# Caught it! Now find the bag

The first-missions hunt (6 Dec 2026): back from the first catch on a new save's
first raid, Oak said **Got it! Now for Joy's MEDICINE BAG - the compass points
to it. A hunter heard that fight!** - the find's own "Got it!" a minute early,
a description of what the compass was doing rather than a word to follow it,
and a report of a hunter rather than a word to hurry.

Now: **Caught it! Now find Joy's MEDICINE BAG - follow the compass. Quick, a
hunter heard that!** On a raid with no mission it is **Caught it! Get PIDGEY
out by WESTWARD ROAD. Quick, a hunter heard that!** (`world/firstCatch.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/firstRaid.mjs <url> <dir> --shots --catch
--window=1280x800` (which now pictures this box, `oak-after-the-catch`) on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after).
