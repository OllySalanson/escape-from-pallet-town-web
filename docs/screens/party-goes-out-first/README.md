# Who goes out first, said plainly

The PARTY screen a raid opens said **Bulbasaur is sent out first. ENTER picks it up to move it.**, which wrapped "it." onto a line of its own. Now it says **Bulbasaur goes out first. ENTER picks it up to move it.** on one line. The other lines on this screen change with it:

| When | Before | After |
|---|---|---|
| Only one Pokémon with you | Pidgey is the only Pokémon deployed, so it is the one sent out. | Pidgey is the only one with you, so it goes out first. |
| Holding one, cursor on another | Put the Pokémon you are holding here, and Pidgey where it was. | Swap Pidgey with the one you're holding. |
| Holding one, cursor on itself | Put Pidgey back down where it was. | Put Pidgey back where it was. |
| A swap changed the lead | Pidgey is sent out first now. | Pidgey goes out first now. |
| A swap with nobody to swap with | There is nobody to swap with. | There's nobody to swap with. |

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `party-1280x800.png` from `node tools/playtest/menuShots.mjs <url>?testmode=pixels <dir> --raid --window=1280x800`, run on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
