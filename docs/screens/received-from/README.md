# What you're given, and who from

A keeper's thanks ends on what you received. Four of those boxes named the giver differently from everywhere else: "from Brock" under BROCK's own lines, and "from Angler Ned" after the ANGLER's. The game names people in capitals, by name or with "the" before their tag (`errandKeeperSaid`, as Oak says "Now - the ANGLER wants a word.").

| Before | After |
|---|---|
| You received TM39 from Brock. | You received TM39 from BROCK. |
| You received a GOOD ROD from Angler Ned. | You received a GOOD ROD from the ANGLER. |
| You received HM01 from Captain Hale. | You received HM01 from the CAPTAIN. |
| You received HM04 from Warden Fenwick. | You received HM04 from the WARDEN. |
| You already have HM01 Cut, so Captain Hale gave you ... | You already have HM01 Cut, so the CAPTAIN gave you ... |

| Before | After |
|---|---|
| ![](before-brock.png) | ![](after-brock.png) |
| ![](before-angler.png) | ![](after-angler.png) |

The pictures were taken with `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <dir> --mission=4` (and `=5`). The before pictures are from an older `VITE_EPTW_TEST_MODE=pixels` build with the same lines, and the after from this branch.
