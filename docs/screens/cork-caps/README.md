# Oak's board names a Poké Ball run as the raid does

A Poké Ball run's slip on Oak's board read "POKÉ BALL RUN" over "Two POKÉ BALLS for my box.". The raid itself says "2 POKé BALLS" (#1565), with the house's small é. The line was put in capitals by `toUpperCase`, and the slip's title by a CSS `text-transform` on top of its own capitals. Both now go through `fireRedCaps`, and the stylesheet no longer re-capitalises a slip's name.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with a copy of `tools/playtest/inRoomTalk.mjs` whose save is four jobs down the board (round 4 deals the vale a Poké Ball run), stopped at the board, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
