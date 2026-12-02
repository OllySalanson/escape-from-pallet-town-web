# A veteran's screens

The rest of the fixes from the veteran playtest of the re-clouded harbour
(2 Dec 2026): the cloud's edge, the rim card, YOUR TEAM's chest, the result
screen's job line and the small art things. The pictures marked "the hunt's"
are the playtest's own, at 1280x800. All the others are WSL Chromium against
a test-mode build (`VITE_EPTW_TEST_MODE=pixels`): "before" is `main` (or this
branch before the fix, where `main` could not show it), and "after" is this
branch.

| Finding | Before | After |
| --- | --- | --- |
| 12. A Pokémon at the cloud's edge is sliced by it | ![](12-before-cut.png) | ![](12-after-whole.png) |
| 17. The promenade's rail shows as broken dashes through the cloud's rim | ![](17-before-rail-dashes.png) | ![](17-after-rail-whole.png) |
| 17. A regular's "CUTE POKéMON!" sits half under Joy's box | ![](17-before-call-under-box.png) the hunt's | ![](17-after-no-call-while-she-talks.png) |
| 17. The player's head mark sits on a thought bubble | ![](17-before-mark-on-bubble.png) the hunt's | `veteranHome.mjs` puts a bubble over the mark and asks that the mark is not drawn |
| 11. CHARMANDEF, and the harbour showing round the chest's list | ![](11-before-your-team.png) | ![](11-after-your-team.png) |
| 5. The rim card runs off the foot of a 1280x800 window | ![](5-before-rim-cut.png) | ![](5-after-rim-folded.png) ![](5-after-rim-details.png) |
| 14. The unpaid job's line in red on the wood | ![](14-before-unpaid-red.png) | ![](14-after-unpaid.png) |

## How to make them again

Serve a test-mode build with `python3 -m http.server` from its folder, start
the WSL Chromium, then, each with `--port=<cdp>`:

- `node tools/playtest/cloudEdge.mjs <url>?testmode=pixels <out> --frames=150`
  steps the harbour with each count of banks lifted and fails on any figure
  cut by the cloud. It writes `cut-N-banks-open.png` (12, before) and
  `whole-N-banks-open.png` (12, after).
- `node tools/playtest/veteranHome.mjs <url>?testmode=pixels <out>` makes
  `02-joy-takes-it.png` (17, the call), and checks the head mark and the calls.
- `node tools/playtest/chestNames.mjs <url>?testmode=pixels <out>` writes
  every one of the 151 names into a chest tile, fails on any that does not
  fit or on a gap round the list, and makes `your-team.png` (11).
- `node tools/playtest/menusAudit.mjs <url> <out> --only=hall-rim --fit --veteran`
  fails a rim card that runs past its panel and makes `hall-rim.png`. The 5
  pictures are the real save (`src/game/save/realSave.newcomer.fixture.json`,
  six raids in, so GIOVANNI hunts too) opened at the rim, at 1280x800, before
  and after DETAILS.
- `node tools/playtest/resultShots.mjs <url> <out>` makes `unpaid.png` (14).
- 17's rail is the real save with six banks lifted and the camera at
  THE BATTLE ARENA's foot (72, 39), the promenade still under cloud.
