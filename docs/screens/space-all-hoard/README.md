# SPACE ALL on MEOWTH'S HOARD takes the whole hoard

Three of five first-hour players (usability test, 12 Dec 2026) pressed SPACE ALL
on MEOWTH'S HOARD and got only the BOLTHOLE KEY: the key's box and Oak's call
about the bike broke in, and a second SPACE took the rest.

Now SPACE ALL takes everything - waiting on pieces still being searched - and
only then the key's box and Oak's call are said. The hoard is spent and does not
open again.

| | before | after |
|---|---|---|
| laptop, SPACE pressed | ![](before-laptop-1-space-all.png) | ![](after-laptop-1-space-all.png) |
| laptop, then | ![](before-laptop-2-hoard-again.png) the hoard opens again, everything but the key left | ![](after-laptop-2-key-found.png) the key's box, with the hoard already all in the pack; ![](after-laptop-3-hoard-spent.png) and nothing opens again |
| phone, OK pressed | ![](before-phone-1-space-all.png) | ![](after-phone-1-space-all.png) |
| phone, then | ![](before-phone-2-hoard-again.png) the hoard sliding back in with everything but the key | ![](after-phone-2-key-found.png) ![](after-phone-3-hoard-spent.png) |

## How they were made

Two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), one of
`main` and one of this change, each served by `python3 -m http.server`, played by

    node tools/playtest/keyRaid.mjs http://localhost:<port>/ <dir> --window=1280x720 --all
    node tools/playtest/keyRaid.mjs http://localhost:<port>/ <dir> --phone=portrait --all

Before: `FAIL SPACE ALL took the whole hoard before the key's box (1 of 5)`.
After: every check passes, `(5 of 5)` on the laptop and `(4 of 4)` on the phone.
