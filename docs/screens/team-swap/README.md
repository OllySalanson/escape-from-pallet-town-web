# YOUR TEAM: one from the chest swaps in for one of a full team

The captain, 1 Dec 2026: a KOFFING caught on a raid, healed at the Pokémon
Center, and dragged onto YOUR TEAM with six already going. The screen said
"The team is full.", nothing moved, and the team went see-through with the
harbour showing behind it. The only way in was to drag one of the six back to
the chest first and then drag KOFFING up. And the six little pictures in the
title's 6 OF 6 pill had their legs cut off.

**When the player catches something good, they drop it on the one it replaces
and it is in, the other back in the chest where the new one lay.**

## Before and after

| | Before | After |
|---|---|---|
| KOFFING held over ZUBAT | ![](before-drag.png) Refused, and the stage at half opacity: the harbour shows through it | ![](after-drag.png) ZUBAT's place lit, every other place a dashed target, the stage solid; the card's chip is a green SWAP IN with a swap mark, not a grey TEAM FULL |
| Let go | ![](before-drop.png) "The team is full.", nobody moved | ![](after-drop.png) KOFFING stands where ZUBAT stood, ZUBAT lies in the chest where KOFFING lay |
| ENTER on one in the chest | "Your run party can hold up to 6 Pokémon." | ![](after-enter-in-hand.png) In hand (washed red, as the raid PARTY's slot in hand), the cursor jumped to the lead, every place lit, FireRed's own question: "Swap Bulbasaur in for which Pokémon?" |
| ENTER on one standing | - | ![](after-enter-swapped.png) Swapped; ESC instead puts it down |
| A phone: tap KOFFING, tap ZUBAT | ![](before-phone-taps.png) The first tap refused, the second left ZUBAT at home: 5 OF 6 | ![](after-phone-taps.png) Swapped in two taps |
| The title's pill | ![](before-pill.png) Every icon cut ten rows top and bottom | ![](after-pill.png) Every figure whole |

The phone with one in hand: ![](after-phone-in-hand.png)

## What changed, and why

- **A drop onto one standing swaps when the team is full** (`teamDropDeed`'s
  `swap`, `DeploymentFlow.swapPokemon`): the one from the chest takes that
  place - the lead's too, so it leads - and the one it went in for leaves the
  team and the container. With room on the team the old rule holds: onto a
  place it stands there and the others move along.
- **It lies where the other lay**: the chest is sorted by fit and level, so a
  swapped-out one would have jumped elsewhere in the list; `TeamScene`
  remembers a seat for it for as long as the screen is open (`chestSeats`).
- **ENTER or a tap takes it in hand** when the team is full; the next one
  standing chosen is swapped out. ENTER or a tap on it again, or ESC, puts it
  down; one more in the chest takes that one in hand instead.
- **"The team is full."** is now said only when there is nobody to swap with:
  let go on the stage's floor.
- **The faded stage was the drag's "no" grey** (`.is-drag-refused`: half
  opacity and greyscale) on the whole stage and on its line of stands - so the
  room behind the menu showed through, and the places that would have taken
  it read as greyed. A whole stage now says no with a frame, as it says yes,
  and stays solid (the Day-Care's pen and THE TRADER's lawn with it).
- **The pill's icons**: the title strip is 18 game pixels and its pill 12, and
  a party icon is a 32x32 frame, so every one was cut. Every figure on the
  sheet, both frames of all 151, stands in rows 8 to 31 (FireRed draws them
  feet down), so the pill shows just those 24 rows at half size - exactly its
  12 (`ICON_FIGURE`, `--icon-u`). `monIcon.test.ts` measures every species on
  the sheet itself against those rows and fails a clipped one.

## How it was made

`node tools/playtest/teamSwap.mjs <test-mode build url> <out dir> --device=desktop|landscape|portrait [--before]`
against a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`, served
under the Pages subpath) of `main` at d048fa51 for the befores and of this
branch for the afters. It seeds the captain's team - six going and a KOFFING
at level 14 in the chest - and plays the mouse drag, the keyboard and the
finger (a finger drag moves nobody, as only a mouse drags on a menu; two taps
swap). The pill pictures are its first screenshot cut to the pill and drawn
three times over.
