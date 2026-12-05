# A full pack is said once a raid

- `before-a-box-on-each-piece.png`: a full pack walking onto a piece. Before this change every piece crossed raised this box; now only the first one in a raid does.
- `after-shakes-no.png`: the next piece walked onto. Its icon pops over the player's head, shakes no and fades, and the walk goes on.

Made with `tools/playtest/packFull.mjs <url> <dir> --pixels --stepped --loot --second --insertion=greystone-vale` against a `VITE_EPTW_TEST_MODE=pixels` build served by `vite preview`, at 1200x768.
