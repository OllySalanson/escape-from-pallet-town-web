# THE CHEST's GIVE ask names its own keys

With a thing in hand on THE CHEST's POKéMON side, a tap or ENTER on a Pokémon
asks *"GIVE THE QUICK CLAW TO PIDGEY?"*. While the question was up, the keys line
under it still named the page's keys underneath: `D-PAD move · OK team ·
[THINGS] · BACK` on a phone, and `ARROWS move · ENTER team · ... · B things`
on a keyboard. None of those answered anything while the question was up.

It now names the question's own keys, `CHEST_ASK_KEYS` in
`ui/chestPokemonView.ts`: `ARROWS choose · ENTER answer · Y yes · N no`. On a
phone that reads `D-PAD choose · OK answer · [YES] · [NO]`, and because the pad
offers the letter keys a keys line names, YES and NO also stand on the tray,
76x28, beside the question's own 50x16 buttons. Once the question is answered,
the line goes back to the page's keys.

- `before-after-360x740.png`: `main` on the left, this branch on the right.

On this branch, on the phone, the tray's NO put the claw back and gave nothing.
Asked again, the tray's YES gave PIDGEY the QUICK CLAW, and the save says so.

## How they were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served by
`vite preview`, in Playwright's Chromium as `tools/playtest/phone.mjs`'s `narrow`
device. Every press was a CDP touch: CONTINUE, THINGS on the tray, the QUICK CLAW,
its GIVE, then PIDGEY's card. The save was the one a phone run banked after
mission 10, which pays the claw. The before picture is the build of #1737's
branch (`main` at 4d221a21e plus the canvas answer rows, which change nothing on
this screen).
