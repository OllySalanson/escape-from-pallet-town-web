# One BALL CUSHION, and it is the POLICEMAN's

**When** the player brings THE BOLTHOLE KEY home, **the player feels** the house is theirs, and the cushion the POLICEMAN hands over off the step is the one their partner claims as its bed, **and tells a friend** "my Bulbasaur has its own bed".

## The problem (round 3 of the first-session critic, item 6)

The POLICEMAN's reward for the key is a BALL CUSHION (`errands.ts`, `reward`). It is also the partner's bed (`PARTNER_BED_ID`). MEOWTH'S HOARD keeps the key beside one or two of the empty house's small pieces, and the BALL CUSHION was one of the six it could roll. One raid in four (one piece half the time, two the other half, out of six), the hoard offered a BALL CUSHION, and the player took it home and then was given a second one off the step. The house's one reward had already come out of a hoard, and the second was a duplicate.

## The change

The hoard rolls from the other five pieces: PIKA CUSHION, FIRE CUSHION, WATER CUSHION, TROPICAL PLANT and PRETTY FLOWERS. A test in `guidedMission.test.ts` holds that the hoard never holds anything the errand pays, over 200 raids.

| Before | After |
|---|---|
| ![](before-the-hoard.png) | ![](after-the-hoard.png) |
| BALL CUSHION in the hoard, with another one waiting off the step. | WATER CUSHION and PRETTY FLOWERS. The one BALL CUSHION is the POLICEMAN's. |

## How the pictures were made

`tools/playtest/keyRaid.mjs` on a test-mode build of each side (`VITE_EPTW_TEST_MODE=pixels npx vite build`), frame `09-the-rest-of-the-hoard`. Before: main at cf7e9596e with PR 1697's chase fix, which does not touch the hoard. After: this branch on 9d096b28b. Every check the driver makes passes on both.
