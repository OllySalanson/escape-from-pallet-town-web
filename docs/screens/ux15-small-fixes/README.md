# Small fixes from the usability test of 15 Dec 2026

Six things the 15 Dec players hit, each reproduced on a build of `main` before it was fixed. The before pictures are from that build and the after pictures from this branch, both test-mode builds (`VITE_EPTW_TEST_MODE=pixels`). Laptop pictures are 1280x720. Phone pictures are a 412x915 phone held upright, shrunk to half size here.

## A Potion's target takes a thumb anywhere on its card (Amira)

At 5/18 HP, Amira chose ITEM, then POTION, and tapped CHARMANDER's card three times. Nothing happened, because only the name took the pointer, and the name is a strip a few pixels high. Now the whole card takes it. `partyCardTap.mjs` touches the card's picture, away from the name.

| | Phone, touched | Laptop, clicked |
|---|---|---|
| Before: still asking "on whom?" | ![](fight-before-phone.png) | ![](fight-before-laptop.png) |
| After: "CHARMANDER's HP was restored" | ![](fight-after-phone.png) | ![](fight-after-laptop.png) |

## The clock's words wear a rim of their own paper over a figure (Hana)

When somebody walks under the clock, its plate fades so they can be seen. The black words stayed solid, but over a figure's dark outline the digits ran into it, and Hana could not read 3:23 over an old man's face. While the plate is faded, the words now wear a 3-pixel rim of the plate's own paper. They stay where they were, and the figure still shows through the faded plate around them.

| | Phone | Laptop |
|---|---|---|
| Before | ![](clock-before-phone.png) | ![](clock-before-laptop.png) |
| After | ![](clock-after-phone.png) | ![](clock-after-laptop.png) |

## A console score played with no name is kept (Finn, Amira)

Finn pressed ESC at NEW HIGH SCORE / ENTER YOUR NAME, and the board said NO SCORES YET. The score had been dropped. Now it goes on this console's board as YOU, and a line over the game says so. While Pallet Town's boards answer, a console played with no name shows that YOU row inside Pallet Town's board where it would rank, on its own screen only. It is never sent.

| | The board after ESC at ENTER YOUR NAME |
|---|---|
| Before | ![](console-before-board.png) |
| After | ![](console-after-board.png) |

PALLET BLOCKS' card said UP turns, while the game itself says Z X TURN. It now says "Z X or UP turns". A phone's card is unchanged, because a phone has no Z or X.

| Before | After |
|---|---|
| ![](console-before-card.png) | ![](console-after-card.png) |

## The full report's ARROWS read reads (Hana; Nia on 12 Dec)

The report opened with the cursor on BACK TO THE ARENA, under every card, so the arrows did nothing until the player found TAB, which nothing named. Now the cursor opens on the first card with more to read than it shows, so the arrows read it from the first press. The keys line now names TAB as well: "ARROWS read · TAB next card". On a phone, that line says "D-PAD read · [NEXT CARD]", with NEXT CARD as a key on the pad. OK and ESC still go back from anywhere.

| | Laptop | Phone |
|---|---|---|
| Before, as opened | ![](report-before-laptop.png) | ![](report-before-phone.png) |
| After, as opened | ![](report-after-laptop.png) | |
| After, Down pressed | ![](report-after-laptop-read.png) | ![](report-after-phone-read.png) |

## THE BOLTHOLE keeps the player in view on a phone (Amira)

On a phone held upright, the harbour's rooms are drawn twice over, so THE BOLTHOLE is wider than the screen and the camera follows the player. The camera used to stop at the room's walls. At the stairs, on the room's last column, that put the player at the screen's edge, half off it upstairs. Now a followed room's camera looks two tiles into the dark past its walls (`ROOM_DARK_MARGIN`). Upstairs at the stairs, the player was drawn from 328 to 360 of the screen's 360 pixels, and now from 264 to 296. Downstairs they moved from 264-296 to 200-232. A room that fits still stands still in the middle, and the yard is still held to its own edges.

| | Upstairs, at the stairs | Downstairs, at the stairs |
|---|---|---|
| Before | ![](house-upstairs-before-phone.png) | ![](house-downstairs-before-phone.png) |
| After | ![](house-upstairs-after-phone.png) | ![](house-downstairs-after-phone.png) |

## The AI player's phone waits for the stage to re-fit (section 10 of the report)

`tools/playtest/ai-player/act.mjs` now waits two frames after putting a page into a phone's shoes before it acts, as the laptop path already did. Before this, its taps could land on a row from the layout before. This change has no picture.

## How they were made

Each driver was run against a test-mode build of `main` (before) and of this branch (after), served by `python3 -m http.server`, one browser at a time:

- `node tools/playtest/partyCardTap.mjs <build> <dir> --device=portrait|window`
- `node tools/playtest/compassOverFigure.mjs "<build>?testmode=pixels" <dir> --device=portrait|window --under=clock`
- `node tools/playtest/consoleNameless.mjs <build> <dir> --save=<Amira's save>`
- `node tools/playtest/reportReading.mjs <build> <dir> [--device=portrait]` (gone with that page: `tippedOut.mjs` plays the full report now)
- `node tools/playtest/roomsUpright.mjs <build> <dir> --save=<Amira's save> --device=portrait --rooms=bolthole@bolthole-upstairs,bolthole-upstairs@bolthole,bolthole`

Every driver except `roomsUpright.mjs` exits 1 on the before build and 0 on the after build.
