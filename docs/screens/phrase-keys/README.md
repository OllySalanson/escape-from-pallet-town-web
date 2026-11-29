# The phrase list's keys stand along its own foot

The cynic's menu teardown (28 Nov 2026), row 11. In the harbour, T opens the quick-phrase list. Its keys line ("[ARROWS] CHOOSE [SPACE] SAY [T] CLOSE") was drawn on the screen's foot, over the player's own figure. It now stands along the list window's own foot, under a rule, as keycaps (`ui/PhrasePicker.ts`'s `keys`). The hint is kept undrawn, so the controls bar and the touch pad still take the list's letter keys from it.

| before | after |
|---|---|
| ![](before-1280x800.png) | ![](after-1280x800.png) |

`tools/playtest/phrasesPlayed.mjs <test-mode build url> <out> [--port=N]` now fails a phrase list with no keys along its foot, or a hint drawn on the screen's foot while it is open. It reports both on `main`, and neither on this change.
