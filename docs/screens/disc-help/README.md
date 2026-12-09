# A disc's help says whether it is used up

With a disc under the pack's cursor, the help line said "Read TM40 Aerial Ace to a Pokémon. A move learned is learned for good." The second sentence answered a question nobody had asked. The one a player has before reading a disc is whether it is spent, and the pack never said. The flute's help says "It's never used up." and the repel's "One is spent."

Now a TM says "Read TM40 Aerial Ace to a Pokémon. It's used up once it's learned." and an HM says "It's never used up." (`useLabel` in `BagScene.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Each is a raid on a fresh save, Oak's landing line pressed through, with TM40 AERIAL ACE put in the pack, the pack opened and its cursor on the disc. They were taken at 1280x800 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
