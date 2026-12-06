# HELP says what Q, E and Z do in the words the screens use

HELP's IN A MENU OR A FIGHT card said **Q E: Walk a box or a list** and **Z: Closer, on the map and the telescope**. There are no boxes of Pokémon any more (THE CHEST keeps them in one order). On screens, Q and E change tabs ("Q E tab", "Q E shelf", "Q E ways to fight"). While decorating they step through the furniture box ("[Q][E] BOX"), and in the telescope they say NEXT. Every screen that zooms calls Z **ZOOM**.

The rows now say **Flip through tabs and the box** and **Zoom the map or the telescope**. Both fit on one line of the card.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `help.png` from `node tools/playtest/menusAudit.mjs <url>?testmode=pixels <dir> --only=help`, run on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change (after). The audit reports 0 screens failed on both.
