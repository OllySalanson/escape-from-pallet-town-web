# A thing standing at the cloud's edge is whole, as a figure is

The harbour's cloud spills out past a shut piece over open ground, between 6 and 21 pixels (`CLOUD_SPILL`). It used to lie over everything it reached, so its edge took the ends off whatever stood there on ground already woken. With mission 13 home, it cut two benches and a planter on THE GAME CORNER's own square. With five home, it covered the lit end of a warehouse on THE COVE's quay and its net rack. Figures were already drawn whole at the edge ("a figure is whole or not there").

Now the spill is cut round anything standing in it (`spillRoundStanding`). That means planted art on a tile nobody can walk onto, of a thing whose art has an outline, so the ground shows round it somewhere (`standingArt`): a bench, a barrel, a boat, a cart, a warehouse. The fog laps round it. A floor is walked on, so the cloud still lies over a jetty, a start line or a runner. A FireRed tree's block is drawn edge to edge with its own grass, and cut out of the cloud it was a square of grass with ruled sides, so it stays under the fog. The tree in the top right of PIER SQUARE shows the same before and after. The cut is made in the spill's picture rather than by drawing the things again over it, so what stands there keeps the night's wash and its lit windows exactly as they are.

## PIER SQUARE, mission 13 home

| before | after |
|---|---|
| ![](pier-square-before.png) | ![](pier-square-after.png) |

Close up, before on the left and after on the right:

![](pier-square-close-up.png)

## THE COVE's quay, mission 5 home

| before | after |
|---|---|
| ![](cove-quay-before.png) | ![](cove-quay-after.png) |

Close up, before on the left and after on the right:

![](cove-quay-close-up.png)

## How they were made

Each picture is a new save with that many missions home, standing at a tile and photographed: (89,36) for PIER SQUARE and (50,43) for THE COVE. A scratch driver seeds the save and starts the harbour there (`BaseScene` with `{ at }`). The builds are `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and this branch (after), taken minutes apart, so it's night on the harbour's clock in both. The warm patch on the end of the lower bench in PIER SQUARE is the pool of light from the lamp beside it, which the unclouded harbour shows in the same place.
