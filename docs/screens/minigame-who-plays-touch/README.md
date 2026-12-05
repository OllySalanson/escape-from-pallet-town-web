# WHO PLAYS on a phone, in every harbour minigame

On a phone, POKéMON JUMP's plate said "[TAB] who plays", and a phone has no
TAB. The touch pad had no button for it, so a thumb could never change who
jumps (or who picks berries, runs the course or races). The pad also showed
the harbour's LOOK, THINGS and TEAM, lit, and none of them did anything in the
game.

Now every harbour minigame puts the harbour's keys away while it is up, as a
battle does over a raid, and offers WHO PLAYS on the pad while the plate or
the result card names TAB. The plate says "[who plays]", the pad's word.

| Before | After | After, WHO PLAYS tapped |
| --- | --- | --- |
| ![Before](before.png) | ![After](after.png) | ![After, the list](after-who-plays.png) |

The plate's own key line still sits under its countdown bar in both pictures.
That is a separate bug (a keyed line on touch reports no size), fixed on its
own.

Made with `tools/playtest/minigameTouch.mjs` on a `VITE_EPTW_TEST_MODE=pixels`
build, as a 412x915 Android held upright; `--before` against a build of `main`
before the change.
