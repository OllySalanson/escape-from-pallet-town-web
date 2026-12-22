# TAKE EEVEE? shows EEVEE

A veteran player, 22 Dec 2026. BILL gave them an EEVEE, and at the pit's edge the game asked "TAKE EEVEE / NOT NOW" with
CHARMANDER and "+1" under SAFE. EEVEE was the "+1", and moving to NOT NOW changed nothing. "Will I lose my EEVEE if I
take it?" No, and that was the one thing the picture hid.

Now whoever is asked about is first on the plate they would be on, and each answer has its own picture.

| | On `main` | On this branch |
| --- | --- | --- |
| TAKE EEVEE | ![](laptop-take-before.png) | ![](laptop-take-after.png) |
| NOT NOW | ![](laptop-not-now-before.png) | ![](laptop-not-now-after.png) |
| A big phone, 412x915 | ![](portrait-take-before.png) | ![](portrait-take-after.png) |
| A small phone, 375x667 | ![](small-take-before.png) | ![](small-take-after.png) |

`node tools/playtest/askedAtTheEdge.mjs <test-mode build url> <out dir> [--device=laptop|portrait|small]` walks up to
the gate with the EEVEE at base and reads both.
