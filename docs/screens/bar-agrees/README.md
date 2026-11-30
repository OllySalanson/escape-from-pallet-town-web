# The bar's tiles agree with each other

The cynic's row 24.

- **In a fight the bar shows no key tiles.** None of them answers there, and it
  was a row of dead grey ones. SETTINGS, HELP and FULL SCREEN stay. The touch
  pad keeps its tray, dimmed, where a thumb rests.
- **TEAM's head is every tile's**: the keycap beside the word, never over it.
  TEAM stays taller than the rest only for its icons (the team front and
  centre, at the size the captain asked for on 25 Nov). The report would make
  it no taller, but that would cut the icons down, so it is left for him.

Checked and left as they are:

- **Greying during a dialogue already follows the report's rule**, "grey a tile
  only when its key really does nothing". LOOK stays lit because L still
  answers while somebody talks (`BaseScene.touchShortcuts`); every other list
  is held until the line is read.
- **TEAM showing three icons for a team of four** was not reproduced, by the
  report or here. The bar redraws from the scene's own team every 200ms.

| | Before | After |
| --- | --- | --- |
| A fight | ![](fight-1280x800-before.png) | ![](fight-1280x800-after.png) |
| The harbour | ![](harbour-1280x800-before.png) | ![](harbour-1280x800-after.png) |

The befores are the cynic's own shots. The afters were made with
`tools/playtest/battleField.mjs` and `menusAudit.mjs --only=favours` against a
test-mode build. `battleField.mjs` now fails a fight whose bar shows key tiles
(5 on the old build).
