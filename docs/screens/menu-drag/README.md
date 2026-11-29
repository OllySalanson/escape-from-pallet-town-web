# One mouse rule on every menu

The captain's rule (28 Nov 2026), first built for THE CHEST (#1032): hovering
shows what a thing is in the bottom box; press, drag and release is the only
mouse way to move or give something; on release nothing stays picked up; a
click on its own moves nothing; the keyboard stays as it is. The menu audit of
the same day checked every other screen and found eight bugs (B1 to B8) on the
way. This folder shows each screen as it comes under the rule.

## The raid PACK's squares

- A mouse click on a piece no longer picks it up, and a right-click no longer
  opens the browser's own menu over the game (`GridArrangingHost.mouseDragOnly`,
  as THE CHEST has). A drag moves a piece; let go where nothing fits, or off the
  pack, it goes back where it was.
- **B1:** after a drag, the next click was eaten - the drop redrew the squares,
  so the browser sent no click, and the flag waiting for one ate the player's
  next real one. The flag now lasts no longer than the next press, which also
  covers touch, where a tap still picks a piece up.
- **B2:** with eight kinds carried, TIDY sat over the bottom row of squares:
  the squares' window could be shrunk by the list above it. It never is now.
- **B3:** with a disc's longer card up, the CARRIED list was shorter than one
  row of tiles and its MORE strip, so the counts were cut and the strip counted
  every kind as more. PARTNER now stands beside the squares, which are half the
  column wide, and the list always keeps a whole row above its strip.

| Before | After |
|---|---|
| ![before](pack-before-1280x800.png) | ![after](pack-after-1280x800.png) |

After, with the disc's card up, and after a drag: ![disc card](pack-after-disc-card-1280x800.png) ![dragged](pack-after-dragged-1280x800.png)

At 800x600 (the sheet layout, unchanged): ![800x600](pack-after-disc-card-800x600.png)

## How these were made

A test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`), served under
`/escape-from-pallet-town-web/`, played by

    node tools/playtest/menuDrag.mjs <build url> <out dir> --window=1280x800 --screens=pack

which deploys Bulbasaur, Pikachu and Eevee with seven kinds and a disc packed,
opens the pack and plays it with Chrome's own mouse (press, eight moves held,
release). It passed at 1280x800, 1366x768 and 800x600. The before picture is
the same driver on `main` at `277705e2`, where it failed the TIDY, list-room
and click checks.
