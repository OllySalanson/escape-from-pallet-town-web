# The standing board dealt in the worker, while the title is up

CONTINUE into the harbour deals the save's standing board as the harbour opens: the door captions say what the board has on it. That deal searches the vale for every job's stops and the ways out. After the vale itself began to be composed in a worker (`../vale-worker/`), it was the largest part left of that frame on a phone at a quarter of a laptop's speed (390x844, Chrome's CPU slowed 4x).

Now the title hands the worker the part of the save the board is dealt from, once it has read the save (`SaveManager.describe`'s `board`, picked by `standingBoardProgressOf`). The worker deals the board on the vale it has just composed (`dealtStandingBoard`, `world/valeWorker.ts`) and sends it back with the key the page remembers a board under. `standingOffers` takes it when its own key is that one (`takePrebuiltBoard`). The key names everything a deal reads, so a board taken under it is the board the page would have dealt. A board dealt for another key is never taken, and the page deals its own, as before.

CONTINUE waits for the board as well as the vale, the portal's cloud drifting on meanwhile, and never more than 15 s. NEW GAME does not wait for it. A save in a raid has no board dealt, since CONTINUE goes into the raid.

## The same board

`prebuiltCompositions.test.ts` deals boards from the fields the title hands over, copies them as a message is copied, and holds each taken board to the board the page deals for the same save, value for value and as JSON. It does this for a first board, a board seven rounds on with a keeper beaten and the workshop built, and a board before Oak has explained survey stakes. A board for another save is never taken.

In the browser, the save after mission 14 was continued into the harbour on `main` and on this branch, and the cork board opened: every piece of it, its class, its map and its words, hashes the same on both, 16 pieces, FNV-1a `f593b238`. The harbour's captions hash the same too.

![The cork board after CONTINUE, dealt in the worker, 390x844](cork-board-390x844.png)

## Time

The one long frame after the tap, on a phone at a quarter of a laptop's speed (390x844, CPU slowed 4x), `main` and this branch back to back:

| | `main` | this branch |
|---|---|---|
| CONTINUE into the harbour after mission 14 | 4.8 s, 4.2 s | 2.3 s, 2.9 s |
| NEW GAME | 5.8 s, 5.4 s, 5.5 s | 5.5 s, 6.2 s |
| CONTINUE into a raid in MILLBROOK | 2.1 s | 2.4 s |

Dealing the board in the harbour's frame took 1,502 ms on `main`. On this branch it takes 12 ms, the board taken rather than dealt. NEW GAME and a raid have no board to deal, and their times are the same within this machine's noise. Two more NEW GAME runs of the branch, made while the machine was busier, came to 7.0 s and 7.6 s. They spent hundreds of milliseconds of their own time in code that ran in 1 or 2 ms on every calm run, which is the page thread waiting on a busy machine, not work.

![CONTINUE into the harbour, 390x844](harbour-continue-390x844.png)

## The cost

The worker now carries the board's code and what it reads: 253 KB gzipped, from 190 KB, so 63 KB more fetched as the page boots, about 0.05 s on 4G and 0.15 s on slow 4G. The game's first script grows by under 1 KB. The title hands the worker a few short lists, not the save.

## How it was made

A test-mode pixels build of `main` (`b2fcf9d63`, with the vale worker) and of this branch, each with source maps, served by `vite preview`. One headless Chromium was set up as a 390x844 phone at device scale 3, one run at a time, `main` and the branch back to back. The title was stepped to, then the loop let run live with the CPU slowed 4x, and a profile was taken across the tap on CONTINUE or NEW GAME. The saves were a save after mission 14 in the harbour (`after-m14.json`), a new device, and a raid left in MILLBROOK (`free-raid.json`). Shots were taken after the load, then downscaled 3 to 1.
