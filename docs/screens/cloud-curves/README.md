# The cloud's edge curves, as fog does

The captain, 4 Dec 2026, of THE HARBOUR's cloud: he likes it as it is - not the "cumulus sea" of big round balls - but its edges "change direction at right angles, which is not how fog behaves". The plan's "rolling mist" came closest. So the cloud keeps its lumps, inks, gaps and wandering spill (`docs/screens/softer-cloud/`), and only its outline changes: every corner curves. The pit's cloud over the unwalked vale is now the same cloud, with the same edge.

## Four edges, one picked

`edges-board.png` is the same two spots of the harbour - the foot of FOSSIL AVENUE on a new game (left) and the square and its pier (right) - under four edges, each drawn by the harbour's own painter (`tools/base/renderBase.mts`) with only the edge changed:

1. **Today** (top). The spill is measured from the shut tiles, so wherever the tiles turn a corner, so does the cloud: a ruled step at the avenue's foot, square bites round the pier.
2. **Soft**. The distance to the tiles blurred a little (9 pixels): the corners round, but every one alike, and the long runs still read as ruled.
3. **Drift** (picked). The distance blurred further (16 pixels) and read up to 9 pixels to one side or the other in slow waves, so a corner the cloud wraps round fills with a curve, one it pokes out at is drawn back into one, and no two curve alike. The lumps, inks and waves are today's.
4. **Rolling** (bottom). Blurred much more across than down, as mist rolls: it left long horizontal edges as ruled as the ones it replaced, so it was dropped. A fifth, **lobes** (bumps added along the edge), changed too little to show.

Drift is in `src/game/base/cloudEdge.ts` (the field: the signed distance to the cloud, blurred) and `harbourCloudPaint.ts` (`CLOUD_EDGE_SOFTNESS`, `CLOUD_EDGE_DRIFT`, `cloudEdgeDrifted`); `docs/agents/harbour.md` has the note.

## In the game

Played with `tools/playtest/harbourCloud.mjs` on test-mode builds of `main` and of this branch (every check passes on both), in the evening, so the harbour is in its night light:

| | |
|---|---|
| `before-avenue-foot.png`, `after-avenue-foot.png` | A new game at the foot of FOSSIL AVENUE, Joy waiting. The bank on the right ends on a squared shoulder on `main` and a round one here. |
| `before-square.png`, `after-square.png` | The square with four pieces lifted, the ANGLER at the cove's shore. On `main` the cloud turns a right angle by the flowerbed; here it is one curve. |
| `after-avenue-foot-720.png`, `after-avenue-foot-phone.png` | The same at 1280x720 and on an upright phone (`--window=1280x720`, `--phone=portrait`). |

## The pit

The pit's floor is the vale a pixel to the tile, with cloud over what this save has not walked. It had a darker cloud of its own, and walked ground went into it on a dither tile by tile, so a lane walked through the vale was a staircase. Now it is the harbour's cloud (`seaCloudInk`), lit by the hour (`'sea'` in `pitClock.ts`), with the same curved edge at the pit's scale, so a lane is a soft path through it. The jump's cloud sheet and the torn pieces passed on the way down use the same inks.

| | |
|---|---|
| `before-pit-lanes.png`, `after-pit-lanes.png` | A walked town, a block and some lanes, three times size: `main`, then this branch. |
| `pit-hours.png` | The whole pit: `main` by day (top left), then this branch by day, at dusk and at night. |
| `before-pit-720.png`, `after-pit-720.png` | THE RAID ARENA's rim in the game at night, 1280x720, on a new save (nothing walked yet, so all cloud). |
| `before-pit-plan-720.png`, `after-pit-plan-720.png` | Looking down from the rim: the plan card over the pit, whose cloud is calmed so the landing reads (`calmedFloor`, now told the harbour's inks). |

The in-game pit pictures come from `tools/playtest/arenaHall.mjs --window=1280x720`. That script is stale on `main` as well (its cursor and jump checks fail and it stops before coming home), so only its pictures up to the look-down were used.

The pit pictures were drawn with `npx vite-node tools/base/renderArena.mts -- out.png --whole --scale=1 --survey=some [--light=day|dusk|night]`, the lanes with a copy of it whose `--survey=some` walks a few straight lanes and blocks.
