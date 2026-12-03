# Oak's field notes, as cards

The fresh-player playtest of 2 Dec 2026 (finding 4): pressing O twice in a raid
opened ten numbered sentences. A new player read it as a wall and skipped it.

**The feeling.** When the player presses O twice mid-raid, they see at a glance
where everything is (the case east, the gate east, the gym south-east, who is
hunting them) and they run, rather than read.

| Before | After |
|---|---|
| ![Ten numbered sentences under WHAT TO DO NEXT](before-ten-sentences.png) | ![Four cards: a picture, a name, a compass dial and the steps](after-cards.png) |

Each thing out here is one card: a picture of it (the job's case, the gate, the
hunter's face, the gym leader's face), its name, and on the right **the raid
compass's own dial** pointing at it, gold to a thing and green to a way out, with
the steps beside it. Oak's words are only under the card the cursor is on.

| The cursor on the hunter | The smallest window (800x600) |
|---|---|
| ![AGATHA's card under the cursor, Oak's words about the hunter below the list](after-cursor-on-the-hunter.png) | ![The same cards stacked under the job, folding with 2 MORE](after-800x600.png) |

Nothing Oak said is lost: every sentence is under one card or another
(`ObjectiveGuide.test.ts`, "the field notes, as cards"). The radio's first press
is unchanged.

## Directions weighed

- **Cards with the compass's dial** (built). The dial is the one picture a raid
  already teaches; a card's needle reads as "follow this".
- Show THE MAP with pins instead of a list. The menus hunt's fix (#1151) puts
  the compass's pins on THE MAP; a second map behind O would say the same thing
  twice, and it cannot show a hunter's team or a favour.
- Cut the list to its first three sentences. Fewer words, still words, and the
  gym and the favours would be lost.

## How they were made

`node tools/playtest/fieldNotes.mjs <url> <dir>` (the driver went with the screen on 3 Dec 2026, when O became Oak's wireless: `docs/screens/oak-wireless/`) against a `VITE_EPTW_TEST_MODE=pixels`
build of this branch, and with `--before` against one of `main` at 399ec5bf, at
1280x800 (and `--window=800x600`) in the WSL Chromium helper. It deploys a save
three raids in, opens Oak with O and the notes with O again, and walks the cursor
down the cards. The two raids are rolled apart, so the before has an omen line
the after does not.
