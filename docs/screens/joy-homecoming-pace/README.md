# The first homecoming, at the player's own pace

Round 2 of the first-session critic: the first homecoming outlasted the raid it followed, 46 seconds of walking and boxes after a 39 second raid, and the longest wait in it was Joy's square coming out of the cloud while her next line waited. The captain's 6 Dec 2026 script stays as it is, every beat, line and walk: Oak walks the player to Joy on the road, she thanks them for her bag, her square wakes, "Come with me!", all of them walk in together, the bag goes on her counter, she heals the team, and she gives the Leftovers. Only the pace changes, and the captain approved it on 7 Dec 2026:

- Oak, Joy and the player walk at the player's own pace, 150ms a tile (`ESCORT_STEP_MS` in `src/game/base/oakEscort.ts`). Before, it was 210ms, an easy walk slower than the player's own.
- The first cloud lift plays 2.2 times as fast (`FIRST_BREATH_PACE` in `src/game/base/harbourCloudView.ts`). That covers the river up the avenue, the thinning and FireRed's flash through the grey square, and nothing in it is cut. Every later lift plays as before.

## Timings

Game seconds, from `gaps.json` of `tools/playtest/joyHandover.mjs` on each build, at 1280x720. Each box is held a reader's second and a half before SPACE, the same on both builds.

| Part | main | this change |
|---|---|---|
| Oak's "Follow me!" read to Joy's thanks up (the walk down the avenue) | 5.7s | 4.6s |
| Joy's thanks read to her square left grey (the breath) | 6.3s | 3.2s |
| The grey to "Come with me!" up (the flash, then the moment to see it) | 3.8s | 2.8s |
| **Joy's thanks read to "Come with me!" up** | **10.1s** | **6.0s** |
| "Come with me!" read to the bag handed over (the walk in) | 6.6s | 4.9s |
| Oak's "This way!" read to the POLICEMAN's line up | 3.5s | 2.6s |
| **Oak naming JOY at the rail to "To the rail!" read (the whole homecoming)** | **56.4s** | **48.6s** |
| Longest still span (nothing moving, no words up) | 0.4s | 0.4s |

Take away the script's 0.9 second moment to see the square awake (`ESCORT_AWAKE_MS`, kept) and the typing of her line, and the lift itself (the breath, the grey and the flash) went from 8.8 seconds, as `firstRaid.mjs`'s beats read it on main, to about 4.7.

## Pictures

| | |
|---|---|
| `same-moments.png` | The same moments on both builds: 1, 3, 5 and 7 seconds after Joy's thanks is read, main on top and this change below. At 5 seconds main's square is still grey and this change's is in colour; at 7 seconds main's flash is still running out, while on this change Joy is already saying "Come with me!". |
| `before-clip.webm`, `after-clip.webm` | Joy's thanks to the bag handed over at her counter, one frame every 100ms of game time, played at that speed: 22.5 seconds on main, 16.5 on this change. |

## How they were made

Two test-mode builds, each made with `VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web --emptyOutDir` and served on a port of its own with `python3 -m http.server 0`. One build is of main at `a3c65022d`, the other is the same commit with this change. Then, one build at a time:

    node tools/playtest/joyHandover.mjs http://127.0.0.1:<port>/escape-from-pallet-town-web/ <dir>

The table is read off each run's `gaps.json`: when each box first shows, when the screen is next without words, and when the cloud's grey stands still (`b.cloud.frozen`). The picture's cells are `frames/` at those seconds, cropped to the avenue's foot and Joy's square, at half size. The clips are `frames/` 190-414 and 176-340, encoded as VP9 at 640x360.

`tools/playtest/firstRaid.mjs --catch --home` now writes a `home beat:` line at each change of the escort's phase, the walk in to Joy and the room, so a whole first session's homecoming can be read on the game clock as well. On main it read: breath 169.3s, grey 175.7s, awake 178.1s, and "Come with me!" up about 179.0s.
