# PIKACHU rides TEAM PLANET's ship, and is the last to go home

In the robbery film TEAM PLANET take a little girl's PIKACHU, and then he was nowhere on the ship in the pit. A first-time player asked "So we're getting that girl's PIKACHU back?", and nothing answered (the non-gamer playtest, 22 Dec 2026).

| | Before | After |
|---|---|---|
| The first look down, on NEW GAME | ![](first-look-before.png) | ![](first-look-after.png) |
| At the rail, nothing home yet | ![](rail-before.png) | ![](rail-after.png) |
| Thirteen things home, one to go | ![](last-before.png) | ![](last-after.png) |

| Phone, 412 x 915 | Phone, 375 x 667 |
|---|---|
| ![](phone-tall.png) | ![](phone-short.png) |

He is drawn in eight pixels by `scripts/draw-team-planet.mjs`, rides where `base/planetHeist.ts` `PIKACHU_TAKEN` puts him, which is where the coming home film has him too, and goes with the fourteenth thing home. The ball that stands for everything else goes with the thirteenth.

Taken by `tools/playtest/planetRing.mjs` (the rail) and `tools/playtest/planetHeist.mjs` (the first look, 300 ms in) with `tools/playtest/filmOnline.mjs --before`: `main` where this branch left it (before) and this change (after).

**Not picked:** the girl standing at the rail asking for him. He is the picture; she comes back in the last coming home film.
