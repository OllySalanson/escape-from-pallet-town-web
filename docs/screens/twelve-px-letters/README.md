# The 12px letters come through whole

Every chip, caption, speech bubble and the result screen's HOME stamp is set
in the game's face at 12px (`CHIP_FONT_SIZE` in `src/game/ui/screenType.ts`),
and six of its glyphs came out of the cut broken: the `M` of HOME and of
"+ LAMP OIL" lost its V to a stray pixel and a hook, `W` and `w` grew a bar
across one leg, `m`'s arches came out one and two pixels wide and read `rn`,
the double quote filled in to a blob, and `&` thickened (the first session's
look, 9 Dec 2026). HOME, the word every first homecoming is stamped with, read
`HO?ME`.

At 12px those diagonals land so that each row's heavier side falls on a
different pixel column, and the cut keeps a pixel of each. At 13px the face's
capitals are the same 8 pixels tall and these six come through whole, and every
other letter but `C` and `P` (a column narrower at 12px, and whole) is cut the
same pixel for pixel at both sizes. So the six are listed in `CUT_A_SIZE_UP`
(`src/game/ui/pixelText.ts`), cut from the 13px outline - fill and both
outlines - and set on 12px's own line at 12px's letter gap. Re-baked with
`node tools/pixelText/bakeGlyphs.mjs`, the shipped file moved those six
glyphs in the three 12px sets and nothing else. `bakedGlyphs.test.ts` holds
`M`, `W` and `w` mirror-symmetric, `m`'s stems evenly apart and `"` two marks
at 12px, 13px and 14px; on `main`'s file it fails at the 12px `M`.

## Pictures

- `before-after-specimen.png` - 12px lines stamped from the shipped glyph
  file, before on the left, at 5x: "+ LAMP OIL", "MEOWTH'S HOARD", "THE WEST
  BANK", "HOME DONE", `Wow! "Mmm" & more`.
- `before-after-home-stamp.png` - the HOME stamp on the first raid's result
  screen at 1280x720, before on the left, at 4x.
- `before-after-result.png` - the whole result screen, half size.

## How they were made

The specimen is drawn by a short script that reads a glyph file's `12|fill|0`
set and stamps each line exactly as `pixelText.ts` does (the pen moved by each
glyph's advance, the mask set at `pen - inkLeft - left` and `baseline - top`),
once from `main`'s `orangeKidGlyphs.json` and once from this branch's. The
result screens are from `tools/playtest/firstRaid.mjs --shots --catch
--window=1280x720` on test-mode pixels builds (`VITE_EPTW_TEST_MODE=pixels
vite build --base=/`) of `main` and of this branch.
