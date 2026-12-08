# The POLICEMAN lets you keep the key

Mission 2 home, Oak walks you to the POLICEMAN with the BOLTHOLE KEY. Read in order, a new player heard:

| Before | After |
|---|---|
| OAK: "The BOLTHOLE KEY! Let's give it back." | (the same) |
| You handed over the BOLTHOLE KEY. | (the same) |
| POLICEMAN: "Well I never - you found it!" | (the same) |
| POLICEMAN: "And somebody left this on your step." | POLICEMAN: "Keep it - and this, off the step." |
| You received a BALL CUSHION. | (the same) |
| OAK: "Well? Let's see it open!" ... the key turns, the door goes up ... OAK: "In you go - it's yours!" | (the same) |

The first-hour tester caught it (8 Dec 2026). "Your step" made the house the player's before anybody had said so. Then the key turned in the door after it had been handed over. The POLICEMAN now gives the key back, so it can turn in the door, and the cushion comes off the house's step without saying whose house it is. Oak's "it's yours" at the door stays the one place the house is given, as `docs/screens/policeman-thanks/` left it. One line changed: eight words with his name, at the cap `hub/firstHourWords.test.ts` holds the first two missions to.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <dir> --mission=2` against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
