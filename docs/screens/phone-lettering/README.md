# Phone lettering

The captain on his phone, 3 Dec 2026: "grab the loot, the R's the wrong way
around ... all of the lettering is all deformed". The only phone the game's
server saw that day was Chrome on Android.

The game's canvas text is a bitmap font that `ui/pixelText.ts` cut at run time
from the coverage the browser's own text rasteriser handed it. Desktop Linux
Chromium hints a small outline to the pixel grid, and the cut was tuned on
that; Android Chrome does not hint it the same way, so there the 12px capitals
came out seven rows or eight, the middle of `R` back to front, `B` a backwards
`3`, `K` and `S` mangled, and `6` reading as `0`. The fix ships the desktop cut
(`ui/bakedGlyphs.ts`, `ui/generated/orangeKidGlyphs.json`, written by
`tools/pixelText/bakeGlyphs.mjs`) and every browser stamps that.

## How the pictures were made

Builds of `main` (before) and of the fix (after), each
`VITE_EPTW_TEST_MODE=pixels npx vite build`, served under the Pages folder.

- **Phone** (`title-phone-*`, `battle-`, `raid-`, `things-phone-before-after`):
  `tools/playtest/phone.mjs` and `phoneTour.mjs` at `--device=portrait`
  (412x915 at 2.625), with the browser's text unhinted as on a phone:
  `FONTCONFIG_FILE=nohint.conf`, a fontconfig file that includes
  `/etc/fonts/fonts.conf` and assigns `hinting` false and `hintstyle`
  `hintnone`. The pairs are before on the left, after on the right.
- **iPhone size** (`title-iphone-*`): the same at `--device=iphone` (390x844 at 3).
- **Desktop** (`title-desktop-*`): `--device=desktop` (1280x800 at 1) with the
  machine's own hinting. Before and after are the same letters: the shipped
  cut is the one desktop Chromium was already making.

The menus (`things-phone-before-after.png`) are the page's own text, not the
canvas's, and were never affected.
