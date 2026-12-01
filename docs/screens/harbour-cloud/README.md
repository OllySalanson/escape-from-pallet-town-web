# THE HARBOUR under the portal's cloud

The captain's pick of the first-hour plan (30 Nov 2026): SEA OF CLOUD, built to the feel of its first, quieter film. The town's shut parts lie under the same cloud that hides the unwalked vale in the pit; every raid the player comes home from, the pit breathes a bank of it back in and that part of town wakes up. His changes to the plan: home opens with the patch of cloud in front of its door; the sixth bank is the Battle Arena alone, the seventh the Game Corner, the eighth the rest; and players already playing see the new order as a new player does. The rules are `src/game/base/harbourCloud.ts`; `docs/agents/harbour.md` has the note.

## The town

| | |
|---|---|
| `before-harbour.png` | Today: the whole harbour, open from the first second. |
| `after-new-game.png` | A new game, and every save from before the cloud: only THE RAID ARENA and FOSSIL AVENUE stand out of it, with Joy's red roof, the S.S. Anne's funnels and (in the game) a smoking chimney, sparks from Brock's and the Game Corner's glow poking up through. |
| `after-first-breath.png` | One raid home: HARBOUR SQUARE, Joy's, home and the whole street in front of its door. |
| `after-fifth.png` | Five: only the bay is left - the Battle Arena, then the Game Corner, then the rest. |

## In the game

| | |
|---|---|
| `game-03-into-the-cloud.png` | Walking into it from the avenue's foot: a bump, a wobble and a "?", and the cloud's edge laps round the player's feet rather than over them. |
| `game-05-the-river.png` | The first breath: the square's cloud goes up the avenue as a river and down into the pit. |
| `game-06-the-grey-square.png` | The square it leaves stands grey and still, its people too, until the player steps on it. |
| `game-07-the-flash.png` | The first step: FireRed's flash runs out in a ring and the colour comes back behind it. |
| `game-08-harbour-square.png` | Awake: its name, sparkles, and a "!" over everybody in it. |
| `game-09-the-docks-go.png` | The second breath, THE DOCKS': the same river, and no grey to wait on. |
| `game-10-oak-at-the-rail.png` | Oak waits at the rail while his lab is under the cloud, and reads his board out from there. |

## A player already playing

Two saves copied from real play on 23 Nov 2026, before the cloud, are in the repo as `src/game/save/realSave.newcomer.fixture.json` (an AI newcomer's six raids: a fainted Charmander and a Meowth, 120 money, a vault of materials) and `realSave.misty.fixture.json` (a run that beat MISTY: four Pokémon, her badge, 3,600 money, a full vault). Loaded on `main` at `835a38fe` and on this branch, through the title into the harbour, the game held the same thing on both, field for field:

| Save | Pokémon (id, kind, level, HP, moves and PP) | Items and money | Badges | Cloud on this branch |
|---|---|---|---|---|
| The newcomer | same (2) | same | same (none) | none earned: town under cloud |
| MISTY's | same (4) | same | same (`vale-gym-misty`) | none earned: town under cloud |

`src/game/save/harbourCloudSave.test.ts` holds the same of everything the cloud writes: a raid come home from, its bank earned and watched go, and Oak at the rail - every Pokémon, item, coin and badge as it was.

## How they were made

- The town: `npx vite-node tools/base/renderBase.mts -- <file> 1 [--cloud=N]`.
- In the game: `node tools/playtest/harbourCloud.mjs <url>?testmode=pixels <dir> --port=<cdp>` on a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build`), shots 03, 05, 06, 07, 08, 09 and 10.
- The two saves: each seeded as the page's save on both builds, played from the title into the harbour, and the stash and badges read off the scene and compared.
