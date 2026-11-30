# THE RAID ARENA, centre stage

Step one of the first-hour plan Olly picked on 30 Nov 2026: the Raid Arena leaves its corner by the
jetty for the middle of the harbour, a colosseum at the top of an avenue of stone statues, and Oak's
Lab and Brock's Workshop take its old forecourt with the wood opened up behind them.

**The feeling:** when Sam steps out of the door, the colosseum fills the top of the screen with a
stone AERODACTYL either side of its tunnel, and the whole harbour - the avenue, the fountain, the
long pier and the S.S. Anne - runs down from it on one line. Sam knows at once where every raid
starts.

## Before and after

| | |
|---|---|
| `harbour-before.png` | The whole harbour on `main`, drawn by the game's own map code at 1x (130x34). |
| `harbour-after.png` | The same with this change (130x58): the harbour grew 24 rows north for the colosseum. |
| `corner-before-2x.png` | `main`'s Raid Arena: Saffron's Gym with RAID on its plate, by the jetty. |
| `avenue-after-2x.png` | The colosseum and FOSSIL AVENUE down to HARBOUR SQUARE. |
| `west-end-after-2x.png` | Oak's Lab and Brock's Workshop on the old forecourt, the clearing behind them. |
| `crowd-first-tenth-hundredth-2x.png` | The stands outside as a new save, from the tenth raid home and from the hundredth. |

In the game, a test-mode build at the real 3x window (`tools/playtest/harbourTour.mjs`):

| | |
|---|---|
| `game-spawn.png` | Where a visit opens: on the runner between the fire bowls, facing the tunnel. |
| `game-out-of-the-tunnel.png` | Walking out of the Arena after a raid. |
| `game-avenue-foot.png` | The avenue's foot, KEEPERS' ROW and the fountain on the same line. |
| `game-west-end.png` | The quay's west end with the lab and the workshop. |
| `game-night.png` | The avenue at night: the fire bowls burn. |

## How they were made

- The map pictures: `npx vite-node tools/base/renderBase.mts -- out.png 1` on this branch and on a
  snapshot of `main`, cropped.
- The game pictures: `VITE_EPTW_TEST_MODE=pixels npx vite build`, served, then
  `node tools/playtest/harbourTour.mjs <url>?testmode=pixels <dir> --at=...` (and `--clock=night`).
- The crowd strip: the colosseum off `public/assets/raid-arena.png` with each frame of
  `raid-arena-crowd.png` laid over it.

## What is held

The walk tests (`harbourWalkable.test.ts`: two abreast everywhere, from the spawn and the jetty,
with every build in every place), the looks tests (`harbourLooks.test.ts`: one path, nothing wedged,
no bare ground - the runner and the beds count as something to look at now), the door captions
against the colosseum alone (`doorCaptions.test.ts`), the walk up the runner with nothing on it
(`arenaWalk.test.ts`), and the art read back out of the sheet (`raidArenaSheet.test.ts`). In a real
browser every moved door was walked into: the tunnel opens on the great hall, and Oak's Lab, Brock's
Workshop, the Pokémon Center and THE BOLTHOLE open on their rooms.
