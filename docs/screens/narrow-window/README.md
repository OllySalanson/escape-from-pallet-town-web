# A window under 320 pixels wide draws the whole game

The 10 Dec playtest's fault 7: in a 300x700 window the canvas was 320 wide.
Its box ran 20 pixels off the right of the window, and the stylesheet's
`max-width: 100%` squeezed the picture into the window across but not down,
so every figure on the title was drawn thin (`before.png`: canvas 300x480 on
screen for a 320x480 game).

`computeStage` now has the desk's window (`menuStage.placeCanvas`) draw a game
pixel under one CSS pixel when even 1x does not fit, the same both ways and as
big as the window holds (`underOnePixel` in `src/game/display/stage.ts`):
`after.png`, canvas 300x450 on screen for the same 320x480 game, its frame
round it and nothing off the side. Every window that holds 1x is laid out as
before, and so is the touch pad's room, which shrinks its pad for the game and
keeps 1x.

Both shots are 300x700 in the machine's headless Chromium against the dev
server at `?testmode=pixels`, on the title, with the canvas measured: before,
`#app` 320x480 at zoom 1; after, 300x450 at zoom 0.9375.
