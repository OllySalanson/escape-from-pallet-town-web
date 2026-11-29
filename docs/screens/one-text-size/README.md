# One text size for every menu at a given window size

This is row 3 of the cynic's menu teardown (28 Nov 2026). Olly said yes to the critic's pick, which replaces his own 26 November mix ("at the world's size, except long lists").

**Before:** most menus were drawn at a finer pixel than the world. SETTINGS, a Pokédex page, THE CHEST's question and the moment a raid that got out opens on were drawn at the world's pixel (`px-world`) instead. Opening HELP and then SETTINGS doubled every letter, and a Pokédex page was twice the size of its list. At 1920x1080 SETTINGS was 4x while YOUR THINGS was a small 2x grid floating in an empty field.

**After:**
- **One pixel per screen:** every screen is drawn in the menu layer's one pixel. `px-world` is gone.
- **A step up on big screens:** `menuScaleFor` (`src/game/display/menuStage.ts`) now keeps a 520x320 room rather than 560x384, so a big screen's menus go up a step. The menu pixel at each size:

| window | before | after |
|---|---|---|
| 800x600 | 2x | 2x |
| 1213x869 | 2x | 2x |
| 1280x800 | 2x | 2x |
| 1920x1080 | 2x | 3x |
| 2560x1440 | 3x | 4x |

1920x1080 at 3x has 532x320 game pixels, shallower than a laptop's 360. A screen there carries `data-shallow` (`isShallowRoom` in `ui/columnLayout.ts`), and the two screens that were laid out for a laptop's height close up under it:
- **Brock's workshop:** the card beside Brock's room drops its BUILT 0 OF 7 tally.
- **THE CHEST's Pokémon card:** it drops its NEXT LV row.

Three changes hold at every size:
- **Brock's workshop:** the seven builds stand in one row.
- **YOUR THINGS:** the locker's heading says KEPT, as the chest's says SAFE, and its count stands beside ROOM FOR A FIND. Under the squares, KEPT ON A WIPE broke as KEPT ON A / WIPE, and at 3x the button stood over the bar under it.
- **THE CHEST's Pokémon card:** its foot no longer repeats "Your partner, leading", which the help line already says.

| | before | after |
|---|---|---|
| HELP, 1280x800 | ![](before-1280x800-help.png) | ![](after-1280x800-help.png) |
| SETTINGS, 1280x800 | ![](before-1280x800-settings.png) | ![](after-1280x800-settings.png) |
| HELP, 1920x1080 | ![](before-1920x1080-help.png) | ![](after-1920x1080-help.png) |
| SETTINGS, 1920x1080 | ![](before-1920x1080-settings.png) | ![](after-1920x1080-settings.png) |
| YOUR THINGS, 1920x1080 | ![](before-1920x1080-your-things.png) | ![](after-1920x1080-your-things.png) |

Made with `tools/playtest/menusAudit.mjs <test-mode build url> <out> --window=WxH [--port=N] [--fit]`, against test-mode builds of `main` and of this change.
- **Text sizes:** every run now reads each screen's game pixel and type size, and fails a window where two differ. On `main` it reports SETTINGS at 37.5px against everything else's 25px at 1280x800, and at 50px against 25px at 1920x1080. On this change it reports one size on all 23 DOM screens at each of 800x600, 1213x869, 1280x800 and 1920x1080.
- **`--fit` overlaps:** `--fit` now also names anything standing out of the foot of its own window, unless a scrolling box clips it, and any two windows drawn over each other. That is what found the locker, the workshop card and the chest card at 3x.
