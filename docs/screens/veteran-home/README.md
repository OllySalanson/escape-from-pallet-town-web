# A veteran comes home

The fixes for the veteran playtest of the re-clouded harbour (2 Dec 2026),
before and after. The "before" pictures are the playtest's own, taken at
1280x800; the "after" pictures are this branch, at 1200x768, in WSL Chromium
against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`).

| Finding | Before | After |
| --- | --- | --- |
| 1. Joy stands at the shore and will not heal a fainted partner | ![](1-before-joy-wont-heal.png) | ![](1-after-joy-heals.png) ![](1-after-joy-asks.png) |
| 2. A key pressed as the first replay starts cuts it, and the rim card opens over Oak | ![](2-before-replay-cut.png) | ![](2-after-replay-whole.png) |
| 3. A bank wakes out of sight, and the gym ending plays on top of it | ![](3-before-bank-out-of-sight.png) | ![](3-after-camera-goes.png) ![](3-after-camera-back.png) ![](3-after-then-the-ending.png) |
| 6. Joy heals in the square and walks off without her bag | (no picture: the bag was never offered) | ![](6-after-bag-at-the-shore.png) |
| 7. FAVOURS sends you to Oak and Bill under the cloud | ![](7-before-favours.png) | ![](7-after-favours.png) |
| 15. A clean run comes home to an older raid's CHARMANDER FELL HERE | ![](15-before-old-label.png) | ![](15-after-last-raid-named.png) |
| 17. Joy's thought bubble sits on the player's head | ![](17-before-bubble-over-player.png) | ![](1-after-joy-asks.png) the bubble fades while the player stands under it |

The white bar under FAVOURS (finding 7, and still in `7-after-favours.png`)
is not drawn by the game. The WebGL canvas reads black at that spot
(`gl.readPixels` right after a frame), and no page element covers it. It stays
when every object in the harbour scene is hidden. It is a stale tile in
headless Chromium's screenshot, so a player never sees it.

## How to make them again

Serve a test-mode build with `python3 -m http.server` from its folder, start
the WSL Chromium, then:

- `node tools/playtest/veteranHome.mjs <url>?testmode=pixels <out> --port=<cdp>`
  makes 1, 3 and 7 from `src/game/save/realSave.newcomer.fixture.json`.
- `node tools/playtest/pitReplay.mjs <url>?testmode=pixels <out> --port=<cdp>`
  makes 2. It leaves the result as the hunt did (L, then ESC) and presses
  ENTER as the replay starts.
- `node tools/playtest/oakToJoy.mjs <url>?testmode=pixels <out> --port=<cdp>`
  makes 6.
- `node tools/playtest/arenaFun.mjs <url>?testmode=pixels <out> --port=<cdp> --only=memory`
  makes 15.
- 17's "before" picture is the AI player's (`tools/playtest/ai-player/act`),
  started from a lost first raid's storage with the tab closed.
