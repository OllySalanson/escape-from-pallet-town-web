# Who plays is TAB, and the keys over a game stand in the middle of their line

The cynic's row 25, at POKéMON JUMP (and every harbour minigame's ready beat
and result card).

- **TAB opens the list of who plays**, as HELP calls TAB "the next part of the
  screen". It was P, which is YOUR TEAM everywhere else (`readyBeat.PICK_KEY`).
  P now does nothing in a ready beat.
- **The keys line over the game**: its keycaps were the outlined line's whole
  height with their letters at the top edge, since row 9 made them caps. A
  cap is now as tall as its own letters and stands in the middle of the line
  (`ui/keyedLine.ts`).

**Not changed: the jumpers "sunk to the waist".** Read off their pixels, each
jumper's lowest drawn row stands 4px below the ground line, where the scene
means it to, behind the worn patch's lip. What reads as sunk is that a back
picture is cut flat at the waist, as FireRed tucks it under its text box.
Standing them on legs needs either art below that cut or a different staging,
which is a design choice. `gameCorner.mjs` now prints and holds where the feet
are (more than 6px under the ground line fails).

| | Before | After |
| --- | --- | --- |
| Ready | ![](ready-before.png) | ![](ready-after.png) |

The result card, and TAB's list: ![](result-after.png) ![](tab-list-after.png)

The before is the cynic's own shot. The afters were made with
`tools/playtest/gameCorner.mjs` and `tools/playtest/gamesStraightIn.mjs`
(`--room=game-corner --opens=pokemon-jump`, which now presses TAB) against a
test-mode build at 1280x800.
