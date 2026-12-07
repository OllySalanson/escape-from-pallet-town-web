# Learning a move, said the way people talk

The move chooser (`ui/moveChooser.ts`) and the TM screen (`ui/teachScreen.ts`):

| Where | Before | After |
|---|---|---|
| The chooser's way out | DO NOT LEARN ICE BEAM | DON'T LEARN ICE BEAM |
| Its help | Keep all four moves. ICE BEAM is not learned. | Keep all four moves, and skip ICE BEAM. |
| The keys line | ESC do not learn it | ESC don't learn it |
| The disc, when a level-up offers it | TM03 Water Gun is used up once it is learned. / HM03 Surf is not used up. | ...once it's learned. / ...isn't used up. |
| TEACH's CANCEL, pointed at | Do not teach SEEL. Choose someone else, or go back to the pack. | Don't teach SEEL. Pick someone else, or go back to the pack. |
| A move learned into a free slot | A practice swing at the post, and it is one of its moves for good. The HM is not used up. | ...and it's one of its moves for good. The HM isn't used up. |

FireRed's own "SEEL did not learn ICE BEAM." stays, and so does the CANNOT LEARN tag, which is a label rather than speech.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

These were taken by `tools/playtest/teachShots.mjs` against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). TM13 ICE BEAM is read in the raid's own pack and taught to a SEEL with four moves.

The driver failed on main twice, and both fixes are in this change:
- It landed in VIRIDIAN FOREST, which the rim stopped offering when the old maps were put away. It now lands wherever a save is offered, or on `--insertion=`.
- It chose card 3 as the SEEL. The cards follow the party's order, and that order has moved, so card 3 became a SQUIRTLE with a free slot and no chooser ever opened. It now finds the SEEL by name.
