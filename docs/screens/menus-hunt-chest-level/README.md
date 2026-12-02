# THE CHEST's Pokémon: the level clear of its bar, and a short chest that never scrolls

Two things from the menus and battles hunt (2 Dec 2026, finding 11), on the POKéMON tab of YOUR THINGS.
`d` is a 1280x800 window; `p` is a 390x844 phone with touch play on.

| Before | After | What changed |
| --- | --- | --- |
| `before-d-chest-tile.png` | `after-d-chest-tile.png` | A tile's "Lv 5" plate sat over the top two pixels of its health bar, so the level read as written on the bar (the hunt's `z-pk-tile`). The plate now stands a pixel clear of it. 3x clip of the grid. |
| `before-d-chest.png` | `after-d-chest.png` | The whole tab at laptop size. Apart from the level, nothing moves here: three rows of four fit the pane, as before. |
| `before-p-chest.png` | `after-p-chest.png` | On a phone the grid is three across and its pane holds three rows, but it drew twelve places, so a chest of two Pokémon had a MORE strip and a scroll bar. It now draws as many places as fill the pane, and goes on in twelves past that. |

The before pictures show the old drumstick Leftovers from the browser's cache. The apple core that replaced it (#1151) is what the after pictures show, and is not part of this change.

All were taken in the WSL Chromium helper against a `VITE_EPTW_TEST_MODE=pixels` build, driven with `tools/playtest/ai-player/act` on a save where CHARMANDER holds the Leftovers. The before phone picture is the build with the level fix and without the places fix.
