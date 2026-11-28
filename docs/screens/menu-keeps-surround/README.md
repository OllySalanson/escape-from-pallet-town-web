# The frame round the game stays when a menu is up

The captain, 28 Nov 2026: the patterned frame round the game (`display/stageFrame.ts` - the dotted ink field, the ink-red-ink ring, the Poke Ball's belt and button) went black whenever a menu screen came up. The cause was the dark cover every whole screen throws round itself: a `box-shadow` on the menu layer with a 200vmax spread, so a sliver of the harbour at a screen's edge would never show. It covered the whole window, frame and all.

Now the cover is clipped to the game's own box (`gameCoverClip` in `display/menuStage.ts`, applied as `--game-cover` by `stageScaler.ts`). The game is still dimmed under a menu and any sliver of it beside one is still dark; the frame outside the game keeps its pattern, undimmed. Where the game runs past the menu (round the touch pad, a window the FEEDBACK tab's strip cuts into) the cover takes the ring on that side too, so no stray red line stands a few pixels off the screen's edge. On every desktop size measured (1280x720 to 3440x1440) the menu is exactly the game's box, so the ring stays all round.

- `before-b-1920x1080.png` / `after-b-1920x1080.png` - YOUR THINGS (B): the frame and its belt black, then kept.
- `after-m-1920x1080.png` - THE MAP (M), which already kept the frame before the change (its picture then was byte for byte this one) and is unchanged.
- `before-p-1280x800.png` / `after-p-1280x800.png` - YOUR TEAM (P) on a laptop: the thin strips keep their ring and dots.
- `before-x-844x390@3.png` / `after-x-844x390@3.png` - THE POKéDEX (X) round the touch pad, a phone on its side: the pad's surround keeps its dots; the covered game beside the menu is one dark block with no ring left beside it.
- `before-b-640x480.png` / `after-b-640x480.png` - the smallest window: the game fills it, nothing changes.
- `after-p-390x844@3.png` - an upright phone, `after-b-1024x768.png` - a window under the FEEDBACK tab's rule, `after-boutique-1920x1080.png` - THE HARBOUR BOUTIQUE, a shop.

Made with `node tools/playtest/menuSurround.mjs <test-mode build url> <dir> --keys=KeyB,KeyP,KeyM,KeyX --sizes=...` against a test-mode build served under the Pages subpath (`tools/playtest/README.md`, "Memory"), once on `main` and once on the change; the boutique by `tools/playtest/boutique.mjs <url> <dir> --window=1920x1080`.
