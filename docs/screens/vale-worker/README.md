# Greystone Vale composed in a worker, while the title is up

Every way into the game asks for Greystone Vale before its first frame. NEW GAME walks into THE RAID ARENA, whose pit floor is the vale. CONTINUE into the harbour deals the standing board on it. CONTINUE into a raid stands the player in it. The first time anything asks, the page composes the vale from its file: 384x384 tiles, 75 places, every building's room laid in. On a phone at a quarter of a laptop's speed (390x844, Chrome's CPU slowed 4x), that was some two seconds of one frozen frame, on top of everything else the first frame does.

Now the page starts a worker as it boots (`main.ts`, `world/valeWorker.ts`). The worker composes the vale for a new game's doors and for the save's, once when every door but the night's only lays landmarks, and hands the grid back. Its grids travel as typed arrays, given rather than copied (`world/composedTransfer.ts`), and the page makes them back into rows a few milliseconds at a time, between frames, while the title is up. When something asks for the vale, `composeMapFile` takes the grid (`world/prebuiltCompositions.ts`) with the page's own tileset and doors put back on it, and lays the doors as it always has.

The title starts NEW GAME and CONTINUE once the grid is here (`whenPrebuiltSettle`). A player who taps before then sees the portal's cloud drift on while the worker finishes, rather than a frozen frame. The title never waits more than 15 s.

## The same vale

`prebuiltCompositions.test.ts` composes the vale on a grid that went through the worker's packing and unpacking, and holds it to the vale composed on the page, cell for cell, for a new game's doors, for every keeper's door, and for night, which must build whole. It also checks that the tileset's sheets and the doorway objects are the very ones the page's own build has.

In the browser, the raid left in MILLBROOK was continued on `main` and on this branch, and the vale the raid stood in was hashed: its layers, collision, ground, tall grass, warps and tileset sheets. Both are the same 26,231,068 characters, FNV-1a `22226808`.

![CONTINUE into a raid in MILLBROOK, 390x844](raid-continue-390x844.png)

## Time

The one long frame after the tap, on a phone at a quarter of a laptop's speed (390x844, CPU slowed 4x), `main` and this branch back to back:

| | `main` | this branch |
|---|---|---|
| NEW GAME, into THE RAID ARENA | 8.3 s | 5.8 s |
| CONTINUE into a raid in MILLBROOK | 4.6 s | 2.1 s |
| CONTINUE into the harbour after mission 14 | 6.7 s | 4.4 s |

Composing the vale inside that frame (`composeMapFile`) took 2,128 ms, 2,063 ms and 2,045 ms on `main`. On this branch it takes 47 ms, 38 ms and 42 ms, plus 16 to 19 ms to finish unpacking what the worker sent.

![NEW GAME, THE RAID ARENA's hall over the vale, 390x844](new-game-390x844.png)

The worker itself took 1.3 s in Node on this laptop, the vale's file and all, so about 5 s on such a phone. It runs beside the boot's own loading and the title, never on the page.

## When there is no worker

Where workers are missing, the worker fails, or no answer arrives in 30 s, the page composes the vale itself as before. The same happens when the doors asked for are not the doors the worker composed. The suite runs with no workers, so every other test composes on the page as before.

## The cost

The worker is a file of its own, 190 KB gzipped, fetched as the page boots beside the boot's own download: about 0.15 s more on 4G and 0.5 s on slow 4G. It carries its own copy of what it imports, the vale's file included (some 89 KB of it). The game's first script grows by 1 KB gzipped (834,534 to 835,527 bytes) for the unpacking and the wait.

## How it was made

A test-mode pixels build of `main` at this branch's base (370a746b1) and of this branch, each with source maps, served by `vite preview`. One headless Chromium was set up as a 390x844 phone at device scale 3, and one run was made at a time, base and branch back to back. The title was stepped to, then the loop let run live with the CPU slowed 4x, and a profile was taken across the tap on NEW GAME or CONTINUE. The saves were a new device, a raid left in MILLBROOK (`free-raid.json`), and a save after mission 14 in the harbour (`after-m14.json`). Shots were taken after the load, then downscaled 3 to 1.
