# The harbour's lists are dimmed on the pad while the player is taken through a beat

Home from the first raid, Oak walks the player out of THE RAID ARENA, down to
JOY, in through her door and on to the POLICEMAN. Every frame of a walk like
that ends before the harbour reads its lists (`BaseScene.updateWalking`), so
FAVOURS, THINGS, TEAM, MAP and SAY did nothing, yet the touch pad showed them
lit the whole way and a finger on them opened nothing. They now stay in their
places, dimmed, as they already were under a line of dialogue
(`docs/screens/pad-held-keys/`); LOOK is read before all of that and stays lit.
The same holds for every beat the player only watches: BLUE at the rail, the
partner out of its ball, the camera away at a part of the harbour waking, the
harbour's last cheer, a door or the bed going dark.

- `before-oaks-walk.png` - main, Oak leading the player out of the arena's
  tunnel with JOY's MEDICINE BAG: every key lit.
- `after-oaks-walk.png` - this change, the same frame: LOOK lit, the lists dimmed.

Made with `node tools/playtest/oaksTour.mjs <build> <out> --mission=1 --phone=iphone`
(add `--before` for main) on a `VITE_EPTW_TEST_MODE=pixels` build, the 390x844
iPhone of `tools/playtest/phone.mjs`. The tour now checks the pad at that frame.
