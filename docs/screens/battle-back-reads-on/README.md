# BACK reads a battle line on

On a phone, BACK under a battle line did nothing: no sound, no motion, and the line stayed up. Only OK read it on. FireRed's text printer reads a line on with A or B (`JOY_NEW(A_BUTTON | B_BUTTON)`), and in a raid BACK already skips the talk, so the dead tap was a departure with no reason behind it.

BACK now reads a battle line on as OK does: Backspace, Escape and the touch pad's BACK. The evolution still stops on B, as FireRed's does. It takes no B for its first half second (`RELEASE_ARMING_MS`), so the second half of a double tap that read "grew to LV. 16!" on cannot also stop it.

`back-360x740.png`: a 360x740 phone in a wild fight, played by touch. From the left: the opening line, BACK tapped before this change (the line stays), and BACK tapped after it (the commands). The first frame's SPACE is the driver's doing: it deployed by keys, which takes the page out of touch play until the first tap.

Made against test-mode builds (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`) with a scratch driver: deploy a new save, start a wild fight the way the grass does, tap the pad's BACK on each line, and fail if a line does not move on.
