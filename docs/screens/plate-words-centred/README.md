# A name plate's words stand in the middle of it

A fresh newcomer pass of missions 1 and 2 on an iPhone (390x844, played by touch, `EPTW_DEVICE=iphone`), at the first jump over the rail.

Before, the gold name plate over the pit (MILL SQUARE) set its words a pixel too low. The 12px lettering inks rows 3 to 10 of its 14-pixel line, so in a 13-pixel plate the letters stood on the bottom of the gold frame with three rows of plate over them. The desktop showed it too. The same offset was used for every plate of this kind: the hall's ways in and marks, the portal's way in, the player's banner and a raid's landing streak.

Now they all take their height and where their words stand from `src/game/ui/namePlate.ts`. The words sit level with the plate's top, with two rows of plate above them and one below, as the vale overview's title already did.

- `before.png`, `before-close.png` (`main`): the first jump, and the plate four times over.
- `after.png`, `after-close.png`: the same moment on a fresh save.
