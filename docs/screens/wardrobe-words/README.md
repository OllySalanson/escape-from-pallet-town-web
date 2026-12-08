# A raid's clothes say what they are, and no more

Each of the 12 clothes a raid can find ended its description on the same sentence: "Found only on a raid: bring it home and it's in YOUR WARDROBE." In the pack that sat over the help bar's own "Carry it home and it's in YOUR WARDROBE, upstairs in THE BOLTHOLE.", the same thing twice in one panel, and in the raid itself "found only on a raid" is the one thing the player already knows. It is the furniture's template again (`docs/screens/furniture-words/`).

Now a description is the piece: "A jacket gold as the legendary bird of the Power Plant." The help bar still says where it goes, and THE HARBOUR BOUTIQUE still shows a raid piece on its own "Found on raids" shelf with "Only ever found on a raid." on its card (`look/boutiqueView.ts`, which reads the piece's own note, not this description).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are a raid deployed, Oak's landing line pressed through (a player's B waits for the box), a ZAPDOS JACKET put in its pack as a find is (`Bag.takeFind`), the pack opened and its cursor moved onto the jacket, with the loop paused and stepped throughout, on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after), at 1200x768.
