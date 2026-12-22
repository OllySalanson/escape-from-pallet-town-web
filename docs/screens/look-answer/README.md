# LOOK answers, even with nothing to name

The new-phone testers, 22 Dec 2026. LOOK names everything on the screen that has a name. Where nothing had
one the button went down and the screen stayed as it was, so it read as a button that does not work.

Now a look that finds no name says so over the player's head, `NOTHING TO NAME HERE`, for as long as the
glance lasts. Where there is a name the name is the answer, and nothing else comes up.

Each row is the same upright phone (375x667) and the same real touch on LOOK, on `main` and on this branch.
A raid lands somewhere different each time, so its two spots differ. SQUIRTLE is talking in the harbour only
because the script's tap on OK, a moment before, spoke to it: LOOK answers under a box too.

| | Before | After |
| --- | --- | --- |
| The harbour, nothing named near | ![](harbour-nothing-before.png) | ![](harbour-nothing-after.png) |
| The harbour, beside something named | ![](harbour-named-before.png) | ![](harbour-named-after.png) |
| A raid, nothing named near | ![](raid-nothing-before.png) | ![](raid-nothing-after.png) |

## Making them again

`node tools/playtest/lookAnswer.mjs <test-mode pixels build url> <dir>` on this branch's build, and with
`--before` on `main`'s. It fails if a look goes unanswered, or answers over a name.
