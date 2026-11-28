# A Pokémon just caught is never an empty square in the PACK

Olly, 28 Nov 2026: in a raid he caught a Doduo and opened the pack with B. The
Doduo's 2x2 squares were empty, with no picture, for three or four seconds,
and then the Doduo appeared beside the other things. He says it happens
whenever he first gets something.

## Why

The pack draws a carried Pokémon as its battle picture in a page image (an
`<img>`). The game loads every picture once when it starts and keeps it, so
the browser can draw it straight away. But keeping a picture is only a hint to
the browser. If the browser has let go of it, the picture has to come again
from the browser's disk or from GitHub Pages, and the squares stay empty until
it arrives.

On this machine's Chromium the kept pictures were never let go. A new catch
drew in the same frame the pack opened (0 ms, no request), in test mode, at
real speed, on the live site, with every file stale, over a slow connection,
and after a forced memory purge. So the exact reason Olly's browser let go is
not pinned down here. The fix does not depend on it.

## The fix

- The catch's squares also hold its party icon: the small picture the TEAM
  chip shows, from a sheet that is always on screen and so always ready. The
  icon shows only while the big picture is not drawn yet. It stays if the big
  picture never comes. A picture that is ready shows no icon, not even for one
  frame (`standInUntilDrawn` in `src/game/ui/menuPictures.ts`).
- When a catch lands, its picture is loaded and kept at once, shiny ones too.
  Shiny pictures are not loaded when the game starts.

Nothing new is loaded when the game starts, so its first load is unchanged.

## Pictures

Made with `tools/playtest/caughtPicture.mjs` against a test-mode build
(`VITE_EPTW_TEST_MODE=1 npx vite build --outDir <dir>`), 1280x800.
`--cold --slow=6000` gives the catch's picture an address the page has never
loaded and serves it over a six-second connection. That stands in for a
browser that has let go of the picture.

| | |
|---|---|
| Before, the frame the pack opens: empty squares | ![before](before-pack-opens.png) |
| After, the frame the pack opens: Doduo's party icon | ![after](after-pack-opens.png) |
| After, once the picture arrives (`--slow=1500`) | ![after, arrived](after-sprite-arrives.png) |

`node tools/playtest/caughtPicture.mjs <build> --plain` is the normal case at
real speed: the picture is drawn as the pack opens and no icon is shown.
