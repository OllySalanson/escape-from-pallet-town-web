# Every menu fits a 320-wide phone held upright

The phone hunt, 6 Dec 2026. Every menu screen is laid out for at least 320 pixels across
(`MENU_MIN_WIDTH` in `src/game/display/menuStage.ts`), and on a phone the menus' box kept an
8-pixel gutter each side of the window (`touchLayout.ts`). On a 320-wide phone (an iPhone SE of
2016, or Android at its largest display size) that left 304, so every menu was drawn 8 pixels off
the right of the window: the X to close it was cut in half, and the right-hand column of YOUR
THINGS, THE CHEST and the rest ran off the glass. `menusAudit.mjs --fit` at 320x568 found 22
screens over the edge.

Now the gutter gives way before a menu does: it is 8 pixels only while the window still leaves
320 between them, so a 320-wide phone's menus run edge to edge. Every phone 336 or wider is
unchanged. The audit now finds one screen over its edge: BROCK'S WORKSHOP's BUILD IT, which does
not fit inside its own panel at that size.

| Before (`main`) | After |
| --- | --- |
| ![](before-things.png) | ![](after-things.png) |
| ![](before-settings.png) | ![](after-settings.png) |

## How it was made

`tools/playtest/menusAudit.mjs --fit --veteran` on a `VITE_EPTW_TEST_MODE=pixels` build, with a
scratch copy of the tool that adds a 320x568 phone (device pixel ratio 2, touch) to `DEVICES`.
The "before" is the same run against a build of `main`.
