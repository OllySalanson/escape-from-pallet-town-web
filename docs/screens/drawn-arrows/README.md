# The arrows are drawn, not cut from a stranger's font

The game writes four filled arrows on its canvas: the dialogue's `▼` prompt,
the battle cursor's `▶`, the `▼` and `▲` of a list's page mark, and a door
caption's way to press. Orange Kid has none of them, so each one was cut to the
pixel grid from whatever font the player's system falls back to. On the desktop
these pictures were taken on, that came out like this:

- the battle cursor stepped 1, 3, 5, 7, 6, 4, 2 pixels down its rows, lopsided;
- `▲` came out a column narrower than `▼` and off-centre over its base;
- the dialogue's `▼` was a ragged wedge as tall as it was wide.

Every other system's fallback face would cut them differently again.

Now they are drawn (`src/game/ui/drawnArrows.ts`): FireRed's own arrow, a
triangle stepped one pixel a row, so its sides run at 45 degrees to a single
pixel at the point. Each is fitted to the capital H of the size it is set at,
centred on the capitals, and the same on every machine. Among the 12px to 14px
capitals `▼` is seven wide and four tall, and `▶` four wide and seven tall.
`bakedGlyph` hands them out where the shipped glyph file has none, outlines
included. The battle's rows stand in a gutter as wide as the cursor and a
space, so they sit four pixels further left beside the narrower `▶`.

| | Before | After |
|---|---|---|
| The battle cursor on FIGHT | ![](before-cursor-zoom.png) | ![](after-cursor-zoom.png) |
| The dialogue's prompt | ![](before-prompt-zoom.png) | ![](after-prompt-zoom.png) |
| A fight's bag, page 1 | ![](before-1-zoom.png) | ![](after-1-zoom.png) |
| A fight's bag, page 2 | ![](before-2-zoom.png) | ![](after-2-zoom.png) |
| The whole fight | ![](before-battle.png) | ![](after-battle.png) |
| The whole box | ![](before-dialogue.png) | ![](after-dialogue.png) |

## How they were made

On test-mode builds (`VITE_EPTW_TEST_MODE=pixels`) of main and of this branch,
at 1280x800, with the loop paused and stepped. A new save with Charmander and a
pack of six medicines deploys (`tools/playtest/deploy.mjs`). The first picture
is the landing's box with its prompt showing. The box is pressed through, and a
level 3 RATTATA is met (`WorldScene.transitionToBattle`). That gives the
commands with the cursor on FIGHT, ITEM's first page, and its second after Down
past the fourth card. The close-ups are those screenshots cropped and enlarged
six to eight times, nearest neighbour, with ffmpeg.
