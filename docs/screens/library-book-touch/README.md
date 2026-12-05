# THE GREAT LIBRARY's book on a phone

With the golden book open on a phone, the touch pad showed the harbour's LOOK,
THINGS and TEAM, lit. The book is drawn on the canvas and the harbour under
it is paused, so none of them did anything. The book also said "[D-PAD] or
click a page to turn", and a phone has nothing to click.

Now the book puts the harbour's keys away while it is open, as a battle and a
harbour minigame do (`dimsTouchTray`), and while the game is played by touch
every "click" the game says is "tap" (`input/touchWords.ts`). That reaches the
raid's landing card too ("or click one").

| Before | After |
| --- | --- |
| ![Before](before.png) | ![After](after.png) |

Made with `tools/playtest/libraryBookTouch.mjs` on `VITE_EPTW_TEST_MODE=pixels`
builds as a 412x915 Android held upright: `--before` against `main`, and the
after against this change, which fails on any harbour key left on the pad or
a "click" in the book's hint.
