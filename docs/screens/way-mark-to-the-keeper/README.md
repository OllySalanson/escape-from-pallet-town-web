# The way mark points at whoever has a word for you

**When** Oak hands the harbour over after THE BOLTHOLE and walks off to stand at his lab's cloud, **the player feels** there is somebody to see before anything else, **and tells a friend** "the arrow just took me to Oak and he had a parcel job for me".

## The problem

The fresh-player usability test of 12 Dec 2026 (finding 3, five of five players): when a beat handed control back, nothing showed what came next. Out of THE BOLTHOLE, Oak said "You're free to explore now!" and went to stand at his lab's cloud with the parcel in his thought bubble. The yard's floor arrow pointed the other way, up to THE RAID ARENA's door. Leo "stood there". Jo: "I do not know what else this town lets me do."

## The change

Whenever the player is free in the yard (nobody leading them and nothing being said) and the keeper at the shore has a word for them, the yard's way mark stands on the tile before that keeper, pointing at them. A keeper has a word while their mission has not been told this sitting, or while its thing has come home and is ready to hand over. Once they have had their word, the arrow goes back to where it pointed before: THE RAID ARENA's door for a newcomer, and nothing for a veteran. There are no words, just the arrow FireRed already uses, put where the next mission is. (`BaseScene.theWayOnWhenFree` and `settleTheWayOn`, with `beforeTheKeeper` and `keeperHasAWord` in `base/bankMissions.ts`.)

At JOY's counter the arrow already stands on her mat while Oak waits outside with the POLICEMAN's word (`docs/screens/joy-way-out/`), and Pat's picture from the test shows it there. The yard was the gap.

## Laptop, 1280x720

| Before (`main`) | After |
|---|---|
| ![](before-laptop.png) | ![](after-laptop.png) |
| Free in the yard, the arrow points up the avenue to THE RAID ARENA's door. Oak stands at his lab's cloud with the parcel, off screen and unmentioned. | The red arrow at the screen's edge points down the avenue, the way to Oak. |
| | ![](after-laptop-near.png) |
| | Followed, the floor arrow stands before Oak, under his parcel. |
| | ![](after-laptop-told.png) |
| | Once he has said it and stamped MISSION 3, the arrow goes back to THE RAID ARENA's door: the parcel is out in the vale. |

## Phone, 412x915

| Before (`main`) | After | After, followed |
|---|---|---|
| ![](before-phone.png) | ![](after-phone.png) | ![](after-phone-near.png) |

## How it was made

`node tools/playtest/wayOnKeeper.mjs <url> <out> --window=1280x720` (or `--phone=portrait`), with `--expect=arena` for `main`. It runs on a `VITE_EPTW_TEST_MODE=pixels` build of each side served at `/`, from a save just home from the second raid: JOY's bag and THE BOLTHOLE's key handed over, and Oak's parcel given but not yet said. It follows the arrow as a person would, stops three tiles short for the near picture, then presses SPACE through Oak's boxes.

## Rejected

- **A "!" over the keeper.** The captain, 1 Dec 2026: nobody spoken to about a part of the map wears one, and the thought bubble already says what they want.
- **Oak naming the next step in his hand-off line.** That fixes words with more words. Naming keys on screen is the captain's decision 1 in the usability report, so it is not decided here.
