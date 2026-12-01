# The fifth ring out from Mill Square: the far places

Greystone Vale's five far places are reached past 300 steps, or only by boat, cave or night. On
1 Dec 2026 they showed 0.6 to 1.6 figures a screen against Millbrook's 4.6. Each was filled in its
own idea (`tools/mapcraft/worlds/greystoneVale/fifthRing.test.ts` holds it).

| Place | Before | After |
|---|---|---|
| THE MOOR CHAPEL (night only) | ![](moor-chapel-before.png) | ![](moor-chapel-after.png) |
| STORMCROWN | ![](stormcrown-before.png) | ![](stormcrown-after.png) |
| THE LOST GARDEN | ![](lost-garden-before.png) | ![](lost-garden-after.png) |
| FROSTREEF | ![](frostreef-before.png) | ![](frostreef-after.png) |
| EMBER ISLE | ![](ember-isle-before.png) | ![](ember-isle-after.png) |

The marks: people red, Pokémon yellow (a beat's other tiles paler), trainers purple, signs white,
landmarks cyan, item spots green, berry trees pink, ways out black.

## How they were made

`npx vite-node tools/mapcraft/see.mts -- tools/mapcraft/worlds/greystoneVale/<place>.ts <export> <out.png>`
draws one district alone with everything on it marked. The before pictures are the same command run
on each program as it stood on `main` before this change (`git show origin/main:<path>` into a
scratch file beside it).

The measure is `npx vite-node tools/tileset/screens.mts -- --rings`, figures a screen before → after:
THE MOOR CHAPEL 0.6 → 5.3, STORMCROWN 1.0 → 4.0, THE LOST GARDEN 1.2 → 4.2, FROSTREEF 1.6 → 4.6,
EMBER ISLE 1.6 → 4.1.
