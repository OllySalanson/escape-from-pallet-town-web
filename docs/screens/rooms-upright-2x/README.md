# Rooms on a phone held upright, drawn twice over

On a phone held upright the stage is about 390 game pixels wide and 460 tall,
and a room is about 240 by 144. Drawn at the stage's own scale, the POKéMON
CENTER was a strip across the middle of the phone with four fifths of the
screen black round it. Now a room on a stage taller than wide
is drawn at a whole 2x (`src/game/base/harbourZoom.ts`):

- **It stays crisp.** Every room pixel is two screen pixels.
- **The camera follows the player** in a room wider or taller than the screen,
  as FireRed's does. A room that still fits at 2x (THE PRIZE WINDOW) stands
  still in the middle.
- **The dialogue box, hint, place board and captions keep their own size.** A
  second camera that is not zoomed draws them.

A desktop window, a phone on its side, the yard and THE RAID ARENA's hall are
drawn as before.

The yard followed (`docs/screens/yard-upright-2x/`). The rule now asks the
window rather than the stage, so an SE held upright, whose stage over its pad
is wider than tall, gets 2x as well.

| | Before | After |
|---|---|---|
| POKéMON CENTER, JOY tapped and talking | ![](centre-before.png) | ![](centre-after.png) |
| PROFESSOR OAK'S LAB, OAK tapped and talking | ![](oaks-lab-before.png) | ![](oaks-lab-after.png) |
| THE BOLTHOLE, three steps in | ![](bolthole-before.png) | ![](bolthole-after.png) |

On a desktop window (1280x800) the Center is the same pixel for pixel, before
and after:

| Before | After |
|---|---|
| ![](desktop-centre-before.png) | ![](desktop-centre-after.png) |

Turning the phone on its side mid-conversation goes back to the room as it
always was, with one camera. Turning it upright again comes back to 2x:

![](centre-sideways-after.png)

## How they were made

On a 390x844 iPhone (pixel ratio 3, touch, the pad up) against a test-mode build
(`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of `main` at the branch's base
and of the branch, from a save just after mission 3:

```
node tools/playtest/roomsUpright.mjs <url> <out dir> --save=<save.json> --device=iphone
node tools/playtest/roomsUpright.mjs <url> <out dir> --save=<save.json> --device=desktop
```

The driver starts the base scene in each room, as backing out of a keeper's
screen does. It walks three tiles up with the pad's up arrow, then taps the
keeper. It sends no key, because a key takes a phone out of touch play.

Every desktop shot of the three rooms matched main pixel for pixel. The only
other differences were in the TEAM button's Pokémon, caught on its other
animation frame.
