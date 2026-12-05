# A minigame's plate holds its key line on a phone

On a phone, POKéMON JUMP's plate (and every harbour minigame's) drew its key
line, "[TAB] who plays", below the plate's box, through the bar that runs down
to the start. It could not be read. On the touch pad a line naming its keys is
drawn as one text in a container (`ui/keyedLine.ts`), and that container was
never given a size, so it was none high and the plate stacked nothing under
the names for it. It is sized now, as the keycapped line is on a keyboard.

| Before | After |
| --- | --- |
| ![Before: the line under the bar](before.png) | ![After: the line inside the plate](after.png) |

Both pictures still show "[TAB] who plays" and the harbour's LOOK, THINGS and
TEAM on the pad: the pad's WHO PLAYS is a separate change
(`docs/screens/minigame-who-plays-touch/`).

Made with the driver from that change, `tools/playtest/minigameTouch.mjs
--before`, on a `VITE_EPTW_TEST_MODE=pixels` build as a 412x915 Android held
upright: the before against `main`, the after against this change.
