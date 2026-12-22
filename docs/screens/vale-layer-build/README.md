# Building Greystone Vale's layers without a text key a tile

NEW GAME builds Greystone Vale's map before the hall can show the vale in its pit. On a phone at a quarter of a laptop's speed (390x844, Chrome's CPU slowed 4x), that build is several seconds of one frame. Turning the sketch into the layers the game draws did three things a tile at a time that a number or a row does better:

- **Whether a tile is in a glade** (`tiles.ts`). Here and there a tree is missing from the middle of a wood (`woodGlades`). The wood asks whether a tile is in one for nearly every tile of it, several times over, as it reads the trees round each tile. It asked a set of text keys, `"c,r"`, made new and hashed for each question. Now the glades are a grid of the lattice's cells, asked by number.
- **Choosing the glades** (`lattice.ts`). `woodGlades` keeps a glade a tree apart from the next by asking the nine cells round each candidate. It asked the same set of text keys. Now it keeps a grid of them beside the set and asks that. What it returns is the same set.
- **Pasting the outdoors and every place into one grid** (`mapAreas.ts`). Each of the twenty-five grids was copied tile by tile, every grid's row looked up again for each tile. Now it is a grid at a time and a row at a time, each row looked up once.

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
| Script in `tiles.ts` | 2,085 ms | 1,256 ms |
| Script in `mapAreas.ts` | 1,558 ms | 569 ms |
| Script in `lattice.ts` | 407 ms | 82 ms |
| NEW GAME's one long frame | 15.4 s | 12.1 s |

The frame is one run on a shared, busy machine, so it moves by more than the change alone. The three script rows are the change. In Node on a laptop core, composing the vale whole went from 1.14 s to 0.49 s (the fastest of six).

## How it was made

A test-mode pixels build of each with source maps, served by `vite preview`. One headless Chromium was set up as a 390x844 phone at device scale 3. The title was stepped to, then the loop let run live with the CPU slowed 4x and a profile taken across the tap on NEW GAME. Self time was summed by source file through the build's source maps. The hall shot was taken after the load, then downscaled 3 to 1.
