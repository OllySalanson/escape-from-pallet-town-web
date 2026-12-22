# The way mark is FireRed's floor arrow

The captain, 9 Dec 2026, of the gold chevron that stood over whoever a mission
needs: "can we make the arrow better? It's not very good, is it? It looks really
silly". It was a clip-art V drawn at twice the world's pixel size, the one thing
in the harbour with fat pixels, stood on Joy's apron and beside the READER's
face. Of four looks shot in the game (`docs/screens/way-mark-designs/`) he took
the floor arrow: "Yeah, go with your pick on the arrow".

Now the spot to stand on has FireRed's floor arrow painted on it, at the world's
own pixel size, pointing the way to face there - at the keeper, into a door from
its doorstep, out over a room's mat - and blinking as an exit mat's arrow does.
It lies over the night's wash and the cloud's edge, so it is as bright at night,
and under every caption and figure, so it is never on anybody. While the spot is
off the screen the dialogue box's small red arrow stands at the screen's edge,
pointing the way. Up the hall's runner to the rail the floor arrows lie on every
other tile with a light running up them, the arrows it is not on in their own
darker inks (a see-through white turned pink on the red carpet).

| | before | after |
| --- | --- | --- |
| Beside the READER, home from mission 9 (night, at the cloud's edge) | `reader-before.png`, `reader-before-close.png` | `reader-after.png`, `reader-after-close.png` |
| Joy's floor, following her in with her bag | `joy-before.png`, `joy-before-close.png` | `joy-after.png`, `joy-after-close.png` |
| Up the runner to the rail, a save yet to raid | `runner-before.png`, `runner-before-close.png` | `runner-after.png`, `runner-after-close.png` |
| Off the screen: Oak's walk home to the READER, from THE RAID ARENA's door | (the gold chevron at the edge) | `edge-after.png`, `edge-after-close.png` |

Each is the whole 1280x720 screen, with `-close` at 2x. Made with a
`?testmode=pixels` build of `main` and of the branch and the AI player's `act`:
the READER from a save before mission 9's raid, played through and walked home
with Oak to 60,34, and shot again out at the arena's door for the edge; Joy's floor by restarting the Center as it is entered behind
her (`{ room: 'pokemon-centre', joysBag: true }`); the runner from a new game
through the partner choice, the hall started again at its mat as a first raid's
player comes in.
