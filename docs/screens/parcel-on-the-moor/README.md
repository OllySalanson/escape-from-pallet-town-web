# The first raid after the vale opens climbs onto the moor

**The feeling:** the bolthole key comes home and the cloud rolls off the whole vale. Oak's next want sends the player up out of the village for the first time: a climb up the drove road, kinds in the grass they have never met, his parcel on the moor, and home by a ride they have never taken. They tell a friend "the map opened and the very next job took me right up over the moor".

## What was wrong

The guided-missions plan's moment for coming home with mission 2 is "the whole map just opened" (`docs/screens/guided-ladder/free-play/`), and its benchmarks are Breath of the Wild's plateau and FireRed's Oak's Parcel. Raid 3, the first raid after that moment, followed neither:

- **Same ground as raid 1.** OAK'S PARCEL lay in MILLBROOK. It was put there on 29 Oct (#391), when every favour moved onto the vale, a month before the mission ladder made it the first free raid. Raid 1 was played in the same village.
- **Same start.** With the guided raids over, a new save is offered one landing: the vale's front door, Mill Square, where raid 1 landed.
- **A short walk.** Over 400 seeds the parcel lay a median 28 steps from the landing, and as few as 1. The plan's own picture of raid 3 (`after-4-out-for-the-parcel.png` there) has it glowing on a stall beside the player as the raid opens.
- **Same way home.** The nearest ride home was WESTWARD ROAD on 392 seeds of 400, which raids 1 and 2 had both taken.

So the raid after the whole vale opens was the smallest of the first session. It sat on ground the player had already seen, and nothing in it went near the ground that had just opened.

## What changes

The parcel lies on HIGH MOOR (`hub/errands.ts`). FireRed sends the player for Oak's parcel to the next town up the road out of the first one, and the moor is that road: the old drove road climbs out of Millbrook past its ledges, the drovers' fold and the Grey Stones, to the Moor Gate and its toll house.

| Raid 3, over 400 seeds | Main: in MILLBROOK | This change: on HIGH MOOR |
|---|---|---|
| Steps from Mill Square to the parcel | median 28 (1-90) | median 65 (35-111) |
| Steps on to the nearest ride | median 48 | median 47 |
| The nearest ride | WESTWARD ROAD on 392, as raids 1 and 2 | MOOR GATE on 386, new; GOAT TRACK on 5, WESTWARD ROAD on 9 |
| The parcel in tall grass | 6 of 400 | 41 of 400 |
| Ground the raid walks | the village raid 1 was played in | the climb out of it, all of it new |
| Kinds in the grass | Rattata, Meowth, Grimer, Pidgey, Charmander, all met in raid 1 | Pidgey, Rattata, Jigglypuff, and Caterpie by day or Oddish by night |

The moor's wild Pokémon are levels 3 to 6, as Millbrook's are, and the road to the parcel crosses no grass above level 6. One trainer stands at the drovers' fold, 70 steps out. Mission 4, Brock's crate in GREYSTONE PEAKS, is reached by the trail east off the moor, so raid 4 starts on ground raid 3 opened and goes past it.

Oak's lines say where the parcel is, as they always did: "Wait! My PARCEL's lost on HIGH MOOR." and, after a loss, "It'll turn up on HIGH MOOR again, mark my words." The parcel's description in the pack says it was lost off the drove road on High Moor.

## Pictures

| | |
|---|---|
| `raid-3-route.png` | Seed 26, a raid near the median both ways, drawn on the vale's own tiles. White dots are the walk out from Mill Square to the parcel (red), yellow the walk on to the nearest ride. Main: 29 steps out in the village and 52 home by WESTWARD ROAD. This change: 70 steps up the drove road and 41 on to the MOOR GATE. |
| `raid-3-in-play.png` | Main's raid 3 as it opens, from the plan's own `after-4-out-for-the-parcel.png`: the parcel glowing on a stall a few steps from the player. Then this change's raid 3 played at 1280x720: the parcel on the moor 55 steps up, past the drovers' fold, and the result screen, home by the MOOR GATE with AGATHA on the player's tail. The longer walk was the first in the session that let the hunter catch up. |

## Directions not taken

- **The parcel at THE MOOR GATE itself** (98 steps out, 10 home). The find and the ride would be the same place, so the raid would be one straight walk with nothing to decide after the find.
- **The parcel by the water, at THE OLD LIGHT** (106 out, 25 home by SMUGGLERS' PATH). That is a good raid too, but the moor is FireRed's road out of the first town, and the Peaks trail leaves from it for mission 4.
- **REEDMERE**: the parcel lay in tall grass on 24 seeds of 40.
- **Landing raid 3 on Moor Top**, the moor's own landing. That would be stronger still, but which landings the rim offers is the portal jump-spot design, the captain's open call. The parcel's place needs no new landing.

## How they were made

The numbers come from the real run generator (`generateRunPlan`), deployed as the hall deploys raid 3: two missions home, the parcel in hand and followed, from the one landing a new save is offered. Seeds are spread over 32 bits, as the game draws them. Walks are `stepDistances` over the vale with the player's own links, and each raid's ride is the nearest exit by walked steps.

- `raid-3-route.png`: the vale drawn by `tools/tileset/mapPicture.mts`, with each route traced back along its step field, at half size.
- `raid-3-in-play.png`: `node tools/playtest/raid.mjs <test-mode build> --pixels --window=1280x720 --missions=2 --grab=oaks-parcel --shot=...` against a test-mode pixel build of this change (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`). Of the three raids played that way, two lay the parcel up the moor and went home by the MOOR GATE. One lay it at the moor's foot, 34 steps up, and went home by WESTWARD ROAD, one of the 9 in 400.
