# CONTINUE's accent, off CONTINUE's foot

With a save, the title's top choice is CONTINUE with a detail line under it: `1 POKÉMON · 0 BADGES`. The accent of POKÉMON's É stood on the very next row under CONTINUE's foot, beside its C, and read as a comma: `,CONTINUE`. Found by the mid-range phone hunt, 9 Dec 2026, at 390x844.

Now a two-line choice is one pixel taller (`TITLE_ROW_HEIGHT_WITH_DETAIL`, 34 to 35) and its detail line one pixel lower (`DETAIL_LINE_Y`, 23 to 24). That leaves a clear row between the label's foot and any accent on the detail's capitals. The paper over the label and under the detail stays three pixels. NEW GAME's detail line, ERASES THE SAVE, moves with it, so the two buttons still match.

Two clear rows would have needed two pixels more on each two-line choice. Then the menu no longer fits the smallest stage, 320x240, under the title (`titleMenu.test.ts`, "fits between the name and the chase").

## Before and after

CONTINUE at 390x844, the game's pixels shown three times over for each screen pixel:

Before (`main`):

![CONTINUE before](continue-before.png)

After:

![CONTINUE after](continue-after.png)

The whole title, before and after:

![The title before](title-before-390x844.png) ![The title after](title-after-390x844.png)

## How it was made

A test-mode pixels build of each served by `vite preview`, and one headless Chromium as a 390x844 phone at device scale 3, with a save that has one Pokémon and no badges. The title was stepped until still and shot, then downscaled 3 to 1. The close-ups are crops of the full-size shots.
