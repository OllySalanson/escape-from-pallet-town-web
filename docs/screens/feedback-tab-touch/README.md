# FEEDBACK's typing help on a phone

FEEDBACK's help under the message box said "Type here. TAB takes you on to
TALK and the buttons." A phone has no TAB. The touch pad's tray offers it as
BUTTONS, and the keys line under the screen already said `[BUTTONS]`. Now a
key named in a help sentence goes by its tray word when it is TAB, as a
letter key already did ("X drops one Potion." is "[DROP] drops one Potion."),
so the help reads "Type here. [BUTTONS] takes you on to TALK and the buttons."

- `before.png`: main before the change, a 360x740 Android, a new save, FEEDBACK opened from the corner.
- `after.png`: the same with the change.

Both were made with
`node tools/playtest/cornersTouch.mjs <test-mode build url> <dir> narrow`
(`feedback.png`) against a `VITE_EPTW_TEST_MODE=pixels` build.
