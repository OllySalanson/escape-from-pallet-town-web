# HELP says each key once, under the room it works in

The cynic's row 29.

- **ARROWS and W A S D are one row**: they were two rows of "Walk, and move the
  cursor".
- **A key that works in one room is under that room's name.** C (toss a coin)
  and H (decorate) stood under IN THE HARBOUR, where they do nothing. They have
  their own cards now: IN THE BOLTHOLE (H, and X to put a piece away, which was
  in IN A MENU OR A FIGHT) and AT THE RAID ARENA'S PIT (C).

At 800x600 HELP is still one pane that is read on with the arrows under MORE,
which is how it was made to answer a short window. It has one row fewer.

| | Before | After |
| --- | --- | --- |
| 1280x800 | ![](1280x800-before.png) | ![](1280x800-after.png) |
| 800x600 | ![](800x600-before.png) | ![](800x600-after.png) |

Made with `node tools/playtest/menusAudit.mjs <test-mode build> <out> --window=<size> --only=help`.
That audit now fails HELP when a card has two rows saying the same thing
(REPEAT), which the old build does.
