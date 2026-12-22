# The "X IS OPEN" board: never cut by the window, and it shows what waits there

The usability test of 12 Dec 2026 found two things about the board a homecoming puts up over the pit when a mission home opens more of the vale:

- Jo: the top of "GREYSTONE VALE IS OPEN" looked clipped by the window.
- Jo asked what GREYSTONE VALE is; Leo read "THE CROSSING IS OPEN", then the POLICEMAN's "It took the key to THE CROSSING", as a key wanted to get in.

## Before

The board slid in from above the screen onto its seat, so every frame of the way down (and back up) cut it at the window's top. The driver below measured its top at -21 (laptop) and -20 (phone) pixels.

| Laptop 1280x720 | Phone (portrait) | Jo's own picture |
| --- | --- | --- |
| ![](before-laptop-crossing-drops-in.webp) | ![](before-phone-crossing-drops-in.webp) | ![](before-laptop-vale-jo.webp) |

## After

A board made for the portal fades in as it drops its last few pixels onto its seat, never from above the screen (highest top 0 or 1 at both sizes). It stays up while the cloud rolls back, and carries what waits in the ground it names: the next mission's thing. The pit stands the same picture on its spot as the cloud rolls off it, so the board says where the place is, and the key is shown waiting inside THE CROSSING rather than wanted to get in.

| | Laptop 1280x720 | Phone (portrait) |
| --- | --- | --- |
| THE CROSSING IS OPEN, the BOLTHOLE KEY on MEOWTH'S HOARD | ![](after-laptop-crossing.webp) | ![](after-phone-crossing.webp) |
| GREYSTONE VALE IS OPEN, Oak's parcel on HIGH MOOR | ![](after-laptop-vale.webp) | ![](after-phone-vale.webp) |
| The board dropping in | | ![](after-phone-crossing-drops-in.webp) |

## How they were made

Test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) of `main` and of this change, served with `python3 -m http.server`:

- THE CROSSING: `node tools/playtest/firstRaid.mjs <url> <out> --shots --catch --home --window=1280x720` (and `--phone=portrait`), pictures `crossing-open-board-*`.
- GREYSTONE VALE: `node tools/playtest/keyRaid.mjs <url> <out> --window=1280x720` (and `--phone=portrait`), pictures `vale-open-board-*`; it fails if the board's top ever goes above the window or the board has no picture and pin.

Both watch the board every few frames through `tools/playtest/openBoard.mjs`. Jo's picture is from her own run of the usability test.
