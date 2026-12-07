# Bill names his EEVEE as every box names a Pokémon

Mission 6's hand-over: Bill's "A deal is a deal. This Eevee has been with me for years. Take it." was the one box that named a Pokémon in sentence case. The boxes say CHARMANDER, PIDGEY, and Brock's GEODUDE and ONIX. It now says "This EEVEE has been with me for years."

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=6` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
