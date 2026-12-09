# The chevron stays over a spot beside a keeper

**When** Oak walks the player home to the next keeper at a cloud's edge, **the player sees** who is waiting and what they want, with the gold chevron on the tile they are to stand on, **and walks up to stand there**.

## The problem

Home from mission 9 with MAUD'S LIBRARY BOOK, Oak walks the player to the READER on THE GREEN. The fountain fills the tile below her, so she is spoken to from the tile on her right (59,32). The edge of the gold chevron over that tile touched the edge of her figure, and the rule that keeps it off a keeper's face (`docs/screens/chevron-at-feet/`) read that as somebody standing behind the spot. It put the chevron down under her feet, a tile below the spot: on 59,33, where Oak stands waiting. Following it, the player walked into Oak and was told nothing; stepping up beside her is what starts her talk.

## The change

`chevronTowards` (`src/game/base/wayMark.ts`) now tells somebody behind the spot (in its own column, as BROCK is) from somebody beside it (as the READER is). Behind, it stands below their feet, as before. Beside, it stands on the spot itself, still pointing down, and `BaseScene` hands it the keeper's thought bubble as well as the keeper, so it never rises onto the LIBRARY BOOK she is thinking of. Over a door, or with nobody near the spot, nothing moves.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| ![](before-close.png) | ![](after-close.png) |
| On the way to the READER: the chevron sits on Oak, a tile below her spot. | The same moment: the chevron on the tile beside her, where stepping starts her talk. |

The chevron is wider than a tile and stays centred on the tile it marks, as it does over every door, so the outline of its top-left corner lies over one pixel of the READER's ear.

## How it was made

1280x720, test-mode pixel builds of main at ab05beb3f (before) and of this branch (after), played with `tools/playtest/ai-player/act` from a save taken the moment the READER asked for her book (missions 1 to 8 home, CHARMANDER L9, PIDGEY L6, EEVEE L5). CONTINUE, the healing at JOY, mission 9's raid from the rim to home with the book, then Oak's walk up THE GREEN a tile at a time, a picture at each tile; these are the second, with the player at 60,34. The close-ups are the same frames cropped round the READER and enlarged three times with nearest-neighbour scaling.
