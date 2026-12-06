# The trader says it himself

THE TRADER's card over a Pokémon he will not take is headed **HE SAYS**, and under it the card reported him in the third person: **He has no trade for a SQUIRTLE.** It is his line now: **I've no trade for a SQUIRTLE.** For a kind he has already traded for, it was "He has had his GOLDUCK from you." and is now **I've had my GOLDUCK from you already!** The same words are the status line when a greyed tile is pressed. On the tile itself a screen reader hears "Squirtle, level 8. The trader says: I've no trade for a SQUIRTLE.", so the "I" is his.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `trades.png` from `node tools/playtest/menusAudit.mjs <url>?testmode=pixels <dir>`, run on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The audit reports 0 screens failed on both.
