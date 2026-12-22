# Sketching Greystone Vale, a tile at a time, without text keys

NEW GAME builds Greystone Vale's map before the hall can show the vale in its pit. On a phone at a quarter of a laptop's speed (390x844, Chrome's CPU slowed 4x), that build is several seconds of one frame. Two parts of it did work a tile at a time that a number does better:

- **The sketch's stamp bookkeeping** (`mapGrid.ts`). Every tile written to a sketch asks whether it cuts away a stamped landmark, a tree say. It asked with a text key, `"x,y"`, made new and hashed on every write, in up to four lookups. The vale is 384x384, 147,456 tiles, and every one is written at least once. Now a tile on the map is keyed by its number, `y * width + x`. A tile off the map keeps its text key, because off the map a number would name a tile on it (`mapGrid.test.ts`, "takes nothing drawn on the map for a tile off it").
- **Reading the file** (`mapFile.ts`). A ground letter's material was found by searching a list of every material, made new for each tile. Each material has its own letter, so it is now one lookup. And whether any open outdoor ground is outside every district checked each tile against every outdoor district. Now the districts are laid out on a grid once (`towerFloors.test.ts`, "the outdoors of a map with places").

## The same map

Everything `getWorldMap` hands the game was hashed, key by key, on `main` and on this branch:

- the vale with no door open, with every door open, and composed whole with every door open;
- every other map the game has, with no door open and with every door open.

Every hash matches.

The hall at NEW GAME on a 390x844 phone is pixel for pixel the hall on `main`, compared with the after shot of #1773 (`../pit-edge-known/`):

![The hall at NEW GAME, 390x844](hall-new-game-390x844.png)

## Time

One NEW GAME each at 390x844 with the CPU slowed 4x, profiled:

| | `main` | this branch |
|---|---|---|
| Script in `mapGrid.ts` | 1,015 ms | 270 ms |
| Script in `mapFile.ts` | 953 ms | 485 ms |
| NEW GAME's one long frame | 15.4 s | 12.6 s |

The frame is one run on a shared, busy machine, so it moves by more than the change alone. The two script rows are the change. In Node on a laptop core, the first build of the vale went from 2.1 s to 1.8 s, and sketching the file alone from 78 ms to 39 ms.

## How it was made

A test-mode pixels build of each with source maps, served by `vite preview`. One headless Chromium was set up as a 390x844 phone at device scale 3. The title was stepped to, then the loop let run live with the CPU slowed 4x and a profile taken across the tap on NEW GAME. Self time was summed by source file through the build's source maps. The hall shot was taken after the load, then downscaled 3 to 1.
