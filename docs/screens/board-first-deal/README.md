# The board's first deal without a list of every tile

CONTINUE on a save past the authored missions deals the standing board before the harbour can show, and on a phone at a quarter of a laptop's speed (390x844, Chrome's CPU slowed 4x) that deal is seconds of one frame. Besides its walking searches, three things in it asked the whole vale a tile at a time in a way a lookup does better:

- **Which place a tile is in** (`placedAreaAt`, `world/mapAreas.ts`). The board asks it of every tile of the vale, through `wildAbove`, `stepRolls` and `insidePlace`, and each answer was a search of the vale's 75 places. Now a list of eight places or more is read into a grid once, and a tile is one lookup. The first place listed still wins a tile two places share, as `find` did. A rect that is not whole tiles, or a grid that would be huge, keeps the search.
- **The tiles a district or the ground keeps** (`measureGround`, `objectives/standingBoard.ts`). For every gate keeper it measured, and once more for the open ground, the board made all 210,000 of the vale's tiles as objects and filtered them. Now only the tiles kept are made (`tilesWhere`), in the same order. The longest walk is a loop rather than every open tile spread into one `Math.max` call, which Safari would refuse past 65,536 (the vale has 37,313 walkable tiles today).
- **The top level of a grass table** (`wildAbove`, `world/localEncounters.ts`). A list of the table's levels was made for every tile that rolls, by day and again by night. Now each table's top is read once.

## The same board

`standingOffers` was dealt for six seeds and six rounds (0, 1, 2, 3, 5 and 9), with the save's doors and with every door open, on the shipped roster and on every map: 144 boards, hashed together, the same on `main` and on this branch. The mission-14 save's own board hashes the same too.

`mapAreas.test.ts` holds `placedAreaAt` to the search it replaced, on random lists of 3, 8 and 40 places laid over each other and off the origin, with rects of no size, over every whole tile and a tile between whole tiles, and off every place and not a number at all. It fails when the grid lets the last place listed win a shared tile.

The harbour after CONTINUE on a 390x844 phone, on this branch. Compared with the same shot on `main`, only the flowers and the chimney smoke differ, caught on another frame:

![The harbour after CONTINUE, 390x844](harbour-continue-390x844.png)

## Time

One CONTINUE each into the harbour on a mission-14 save, at 390x844 with the CPU slowed 4x, profiled:

| | `main` | this branch |
|---|---|---|
| Which place a tile is in | 522 ms | 80 ms |
| The list of every tile | 201 ms | none |
| Garbage collection | 514 ms | 326 ms |
| The board's deal, less the vale build it asks for | 2,835 ms | 2,174 ms |
| CONTINUE's one long frame | 8.83 s | 8.26 s |

The frame is one run on a shared, busy machine, so it moves by more than the change alone. The rows above it are the change. The vale build the deal asks for (2.6 s at 4x) is untouched here: building it in a worker at boot is the next piece.

## How it was made

A test-mode pixels build of each with source maps, served by `vite preview`. One headless Chromium was set up as a 390x844 phone at device scale 3 with the mission-14 save in its storage. The title was stepped to, then the loop let run live with the CPU slowed 4x and a profile taken across the tap on CONTINUE. Self time was summed by source function through the build's source maps, and the deal's own time is `standingOffers` inclusive less `getWorldMap` beneath it. The harbour shot was taken after the load, then downscaled 3 to 1.
