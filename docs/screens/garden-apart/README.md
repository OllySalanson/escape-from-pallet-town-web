# THE BOLTHOLE's garden keeps its Pokémon a tile apart

Six kept Pokémon in the garden on THE GREEN (between THE BOLTHOLE and the
Day-Care's fence) started a tile apart, then pottered into a heap at the
garden's west end: Blastoise, Dodrio and Venusaur stood one above the other, and
Butterfree beside them. A party icon is twice a tile wide, so two figures side
by side or one above the other are drawn into each other.

A step now never lands directly beside another garden Pokémon
(`besideAny` in `src/game/base/homeGarden.ts`).

| Before: a heap at the west end | After: two minutes of pottering, each on its own patch |
|---|---|
| ![before](before.png) | ![after](after.png) |

Made at 1280x720 with `tools/playtest/ai-player/act` on a test-mode build
(the explorer save, whose garden holds six): EXPLORE, walk to 49,36, wait.
