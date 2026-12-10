# The harbour's yard on a phone held upright, drawn twice over

The rooms went to a whole 2x on a phone held upright (`docs/screens/rooms-upright-2x/`),
and the yard now follows them, so every safe place reads the same size
(`src/game/base/harbourZoom.ts`). At the stage's own scale a person in the yard
was 16 pixels tall in a view 24 tiles across. At 2x they are 32, in a view about
12 across. Raids stay as they were: drawn twice over, a raid would see 12 tiles
across where a desktop sees 25, and a hunter would come from off the screen
sooner.

- **The window decides, not the game's screen.** An iPhone SE (375x667) held
  upright has a game screen of 374x282 over its pad, wider than tall, so asking
  the screen left the SE's rooms and yard at 1x. Now the window is asked, and the
  SE gets 2x too.
- **The dialogue box, hint, place board, captions and the way mark's arrow keep
  their own size.** A second, unzoomed camera draws them.
- **The night's wash stays under the captions.** It is fixed to the screen but
  laid under the captions and figures. Drawn by the screen's camera, it washed
  every caption and figure at night, so it stays with the world's camera now.
- **THE POINT's telescope** swoops down from the yard's 2x and back to it. Its
  shot behind the player is as close as on a desktop.

| | Before | After |
|---|---|---|
| iPhone 390x844, where CONTINUE stands the player | ![](yard-iphone-before.png) | ![](yard-iphone-after.png) |
| iPhone SE 375x667, the same | ![](yard-se-before.png) | ![](yard-se-after.png) |
| SE, the POKéMON CENTER, JOY tapped and talking | ![](centre-se-before.png) | ![](centre-se-after.png) |

## The way mark when the spot is off the screen

The player stands eight tiles east of the spot the way mark points to. At 1x
that spot is on the screen and the arrow is painted on its floor. At 2x it is
off the screen, and the arrow stands at the screen's left edge, level with the
player, pointing left:

| Before, the arrow on the floor | After, the arrow at the edge |
|---|---|
| ![](way-iphone-before.png) | ![](way-iphone-after.png) |

On the SE it is the same, at the left edge pointing left:

![](way-se-after.png)

## The telescope, upright

| At the telescope | Behind the player, at the glass |
|---|---|
| ![](telescope-upright-at.png) | ![](telescope-upright-behind.png) |

## A desktop window is drawn as before

At 1280x800 nothing about the yard changes: one camera, at 1x, and the two
pictures are the same pixel for pixel:

| Before | After |
|---|---|
| ![](desktop-before.png) | ![](desktop-after.png) |

## How they were made

Against test-mode builds (`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of
#1798's branch (the rooms at 2x, which this is built on) and of this branch,
from a save just after mission 3, at night:

```
node tools/playtest/roomsUpright.mjs <url> <out dir> --save=<save.json> --device=iphone --rooms=yard,yard@23:36
node tools/playtest/roomsUpright.mjs <url> <out dir> --save=<save.json> --device=small --rooms=yard,yard@23:36,pokemon-centre
node tools/playtest/roomsUpright.mjs <url> <out dir> --save=<save.json> --device=desktop --rooms=yard
node tools/playtest/seaTelescope.mjs <url>?testmode=pixels <out dir> --window=390x844
```

`yard@23:36` stands the player on that tile. The driver logs where the way mark
stands (on the floor, or the arrow at the edge with its angle) and why each
caption is or is not drawn. The telescope driver fails unless BACK puts the
harbour's camera back exactly as it was. It passes upright and at a desk.
