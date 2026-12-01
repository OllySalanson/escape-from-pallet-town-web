# THE WRECK's signal station, and every door its path missed

The captain's screenshot of 1 Dec 2026, in a raid at THE WRECK: "there's something wrong with this
flag, and also the pathway between the two houses is all a bit messed up."

## What was wrong

- **The flag was two halves of two flags.** `Overworld.png` draws its flag four times side by side
  as it flaps (columns 3, 5, 7 and 9 of row 29, `flag-frames.png`), packed so close that each tail
  touches the next pole. The prop was cut from column 4: the tail of the first flag, then the pole
  of the second (`flag-on-the-sheet.png`, the second and third columns from the left). It has been
  so since #92 (19 Sep), on every map that stood one. It is cut from column 3 now, and it flies:
  each of its four cells steps through the four frames at FireRed's own tile pace
  (`tileset/overworldSheet.ts`, `world/tileAnimation.ts`).
- **The dark bird over the flag is the vale's sky bird**, FireRed's Fly bird gliding across the
  screen with its shadow three tiles below it (`base/harbourBird.ts`). It flies over everything
  because it is in the sky, and was passing at that moment. Nothing to fix.
- **Both houses' door paths ran a tile beside their doors.** The salvage master's house and THE
  SHIP INN each had their path drawn at the column after the door, since the Wreck was first
  drawn (#323, 13 Oct). The salvage master's was a stub under the house that went nowhere, and
  the signal station's lane ran down into the side of the same house and never met the road.

## What changed

| | Before | After |
|---|---|---|
| THE SIGNAL STATION and the salvage master's house | ![](signal-station-before.png) | ![](signal-station-after.png) |
| SAFARI MARSH's rest house | ![](rest-house-before.png) | ![](rest-house-after.png) |
| GULL STRAND's Fisher Row | ![](fisher-row-before.png) | ![](fisher-row-after.png) |

- **The signal station** now has a lane two wide from the cliff road along the back of the house to
  its door, and stops there. The house moved down a row to make room, its door opens onto the road
  down the cleft, its garden gate opens off the lane, two wide, and its garden is lawn rather than
  pale turf that read as a pond. The bench moved off the lane to look out past the station, and the
  Fearow off the lane's mouth.
- **THE SHIP INN**'s path is under its door, onto the cliff road.
- **The rest house** in SAFARI MARSH: the west path runs on along the front to the door and the south
  road comes up to meet it. The map board moved to where the west path comes in; the shrub in the
  corner is what a player holding left on the Rest House landing walks into.
- **Fisher Row** in GULL STRAND: the flower house's door mat lay under its flower boxes and a pine; a
  path along the two fronts now joins both doors to the net loft's gate.

## What holds it

- `tools/mapcraft/checks.ts`, *a path up to a building comes up to its door*: a hard check, so
  `see.mts` and `world.mts` refuse a district that breaks it. Run on the old Wreck it names both
  houses. These four were the only doors in the vale it found.
- `src/game/world/tileset/overworldSheet.test.ts`: every prop cut from `Overworld.png` is cut whole
  (no art runs on past its edge in its own colour; the eight that do are listed with what each is),
  the flag flies through its four frames on one pole, and no other prop borrows those frames.

## How the pictures were made

`npx vite-node tools/tileset/renderMap.mts -- greystone-vale <out.png> 3 --grid` with
`--crop=292,206,28,18` (the signal station), `--crop=274,148,22,16` (the rest house) and
`--crop=170,214,22,16` (Fisher Row), before on `main` and after on this branch. The renderer draws
the map's tiles but not its people or Pokémon. The two sheet pictures are crops of
`public/assets/Overworld.png` (columns 2-9 of rows 26-31, and columns 3-10 of rows 29-30).
