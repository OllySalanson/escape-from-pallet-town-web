# Every Pokémon stands right in a fight, and a test says so for all 151

The captain, 1 Dec 2026: "I've just entered this battle, and it looks like my Wartortle is halfway through the platform. What the hell? We definitely really need to be testing all of these things, these animation bugs of the Pokemon. They can't be wrong."

![The captain's fight: WARTORTLE sunk into its platform](reported.png)

## Why it sank

Nothing was out of place by its own rule. FireRed draws every back picture **cut flat across the bottom**, where the Pokémon's body goes on below the frame, and stands that cut on the top of its text box, so the cut is never seen. Since #1052 the player's Pokémon stood with that cut on the **middle of a whole platform**. Under the cut you saw the platform's front half, where the legs should have been, so every back picture read as sunk into it. Wartortle's cut goes straight through its shell, so it looked worst. The seating table matched the art exactly, and all 151 back pictures end in a cut.

## What changed

- **Single battle.** The player's Pokémon stands with its cut on the panel's top edge, as FireRed's stands on its text box, and its platform runs on under the panel behind it. The platform's back rim shows behind the Pokémon, and the Pokémon goes on below the frame instead of into the grass. Being whole on its platform was never possible: the art has no feet.
- **Double battle, foes.** The foe pair stood on the platform's back rim, and 64 kinds (Gyarados, Articuno, Snorlax and more) had their heads under the foe's plates. They now stand on the platform's middle, low enough for the tallest picture to stay whole.
- **Double battle, the player's pair.** The second one's frame ran past its plate, so a Charizard's or a Blastoise's cut showed in the gap between the two plates. Both now stand over the first plate's paper, overlapping a little as FireRed's pair do.
- **Fliers.** A lift used to assume FireRed centres every picture in its frame. It does not: Moltres has no empty rows over its head and six under its feet. Aerodactyl and Zapdos were lifted 0.4 px off the top of the screen. The seating table now carries each front picture's real head room, read off the shipped files by `scripts/fetch-frlg-pic-coords.mjs`, and a lift is whole rows.

| | before | after |
|---|---|---|
| 1280x800, the captain's fight | ![](before-1280x800.png) | ![](after-1280x800.png) |
| 390x844 (a phone) | ![](before-390x844.png) | ![](after-390x844.png) |
| single, drawn by the test kit | ![](before-single-wartortle-gyarados.png) | ![](after-single-wartortle-gyarados.png) |
| double: Gyarados and Articuno | ![](before-double-gyarados-articuno.png) | ![](after-double-gyarados-articuno.png) |

The tallest back picture against a flier with no room over its head, at 1280x800: ![](after-1280x800-gyarados-aerodactyl.png)

## Every species, to look through

Each cell is the fight's own field with that species as the foe (front picture) and as the player's Pokémon (back picture), exactly where the game stands them, with the plates and the panel drawn over them as blanks.

- [`contact-sheet.png`](contact-sheet.png): all 151 in a single battle.
- [`contact-sheet-double.png`](contact-sheet-double.png): all 151 in a double, two a side.
- [`contact-sheet-shiny.png`](contact-sheet-shiny.png): all 151 shiny.

## The test

`src/game/scenes/battleSpritePlacement.test.ts` puts every species, front and back, plain and shiny, in a single battle and in both slots of a double, against the pixels of the platform under it, the plates and the panel over it, and the edges of the 320x240 composition every window shows whole. That makes desktop and phone one case. It fails a picture that:

- is missing, is not 64x64, or whose shiny is drawn on different pixels;
- disagrees with its row in the seating table (sunk into its platform, or standing off it);
- as a foe, does not stand on its platform's own pixels, or floats when its kind does not (Geodude and Gastly float by FireRed's own elevation, and no further than the field allows);
- as the player's Pokémon, shows its cut above the panel or plates (sunk into the platform), or tucks it more than 2.5 pixels under them (sunk into the panel);
- has any pixel under a plate, or any pixel off the smallest screen.

`BattleScene.test.ts` ("where a Pokémon's picture comes to rest after every motion") plays the entry slide, the lunge, the hit's blink, the faint and the double battle's bob on the hardest seats - Wartortle, Geodude, Gyarados, Moltres, Diglett - and checks each ends on its seat, or for a faint, straight down out of sight.

Put back the old seat and the Wartortle case fails: "has its straight cut hidden on the edge of what is drawn over it".

## How these were made

    npx vite-node tools/battle/contactSheet.mts -- docs/screens/battle-sprite-placement [--double] [--shiny]
    npx vite-node tools/battle/contactSheet.mts -- <out> --species=8,130 --columns=2 --zoom=2 [--double]

The sheets and the test share one drawing, `src/game/scenes/battleField.testkit.ts`, which lays the scene's own backdrop, seats and covers. The "before" fields were drawn by the same tool run against `main` (d048fa51). The window shots came from `tools/playtest/battleField.mjs` against test-mode builds of `main` and of this change (`--lead=wartortle --foe=geodude`, `--lead=gyarados --foe=aerodactyl`). That check now fails a back picture whose cut ends above the panel or more than 2.5 game pixels under it; against `main` it reports "wartortle's back picture's cut ends 20 game pixels over the panel, sunk into its platform".

## Directions weighed

- **Grass or a front rim drawn over the cut.** Rejected: the cut is above where the feet would be, so any ground that shows straight under it, grass fringe or not, still reads as sunk.
- **Back pictures from a later game, drawn whole.** Rejected: not FireRed's art, and not settled in `ASSET_PROVENANCE.md`.
- **The cut on the panel's edge, the platform behind (chosen).** FireRed's own picture, and what this game's double battle already did with its plate row.
