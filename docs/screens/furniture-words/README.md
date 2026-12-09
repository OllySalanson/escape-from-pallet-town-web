# A piece of furniture's description says what it is, and no more

Every one of the 21 pieces of furniture a raid can find ended its description on the same sentence: "Furniture: bring it home and put it down in THE BOLTHOLE." Mission 2's MEOWTH'S HOARD hands a new save its first, the FIRE CUSHION, and the pack it rides home in said where it goes three times over: the FURNITURE label beside its name, that sentence in its description, and the help bar's "Carry it home and put it down in THE BOLTHOLE." At home, where a keepsake or a coin over the pit's rail hands a piece over, "bring it home" was wrong as well.

Now a description is the piece and nothing else - "A red cushion with a flame on it." - and where it goes is each screen's own line, as it already was: the pack's help bar in a raid, YOUR THINGS' "Put it out in THE BOLTHOLE: DECORATE (H) in the house." at home, and THE GAME CORNER's prize line (`src/game/items/items.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are a raid deployed, Oak's landing line pressed through (a player's B waits for the box), a FIRE CUSHION put in its pack as a find is (`Bag.takeFind`), the pack opened and its cursor moved onto the cushion, with the loop paused and stepped throughout, on `VITE_EPTW_TEST_MODE=pixels` builds of main before and after #1670, at 1200x768.
