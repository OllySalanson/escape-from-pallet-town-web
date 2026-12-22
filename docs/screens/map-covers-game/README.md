# THE MAP hides the game round it, on a phone on its side

A whole screen hides the game under it: where the game's canvas runs past the
menus' room, the room is ringed in black (`#screens`'s cover in `style.css`,
clipped to the game by `gameCoverClip`). That rule asked for a `pixel-ui`
screen, and THE MAP is not one - it is its own picture on near-black - so it
never had the cover.

On a phone on its side the pad hands the menus a column narrower than the
canvas (at 740x308 the game is 400 CSS pixels wide and the menus' room 384),
so THE MAP stood with a strip of live harbour 8 pixels wide down each side,
the game frame's red ring round it - a screen that looked cut short, opened
by MAP on the pad from the first raid on.

The cover is now had by every whole screen, not only a `pixel-ui` one: THE
MAP, and the line-up a lost raid opens on before its account, the one other
screen that is not `pixel-ui` (the same selector; not pictured). A side
column and the hall's panels still leave the game showing.

- `before.png` - main, THE MAP from the pad's MAP key on a 740x308 Android
  phone on its side: the harbour and the red ring either side.
- `after.png` - this change: black either side, as round YOUR THINGS.
- `left-edge-before-after.png` - the left edge of each, twice the size.

A desktop window is unchanged: there the menus stand in the canvas's own box
and the cover only reaches the frame's ink line, as round every other screen.

Made on a `VITE_EPTW_TEST_MODE=pixels` build with a driver in Chrome's phone
emulation (`tools/playtest/phone.mjs`, `narrow-landscape`): a save some raids
in, the harbour, a tap on MAP.
