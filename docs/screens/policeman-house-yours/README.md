# The POLICEMAN says the house is yours

Mission 2 home, Oak walks you to the POLICEMAN with the BOLTHOLE KEY. Read in order, a new player heard:

| Before | After |
|---|---|
| You handed over the BOLTHOLE KEY. | (the same) |
| POLICEMAN: "Well I never - you found it!" | (the same) |
| POLICEMAN: "Keep it - and this, off the step." | POLICEMAN: "Your house! This was on its step." |
| You received a BALL CUSHION. | (the same) |
| OAK: "Well? Let's see it open!" ... the key turns, the door goes up ... OAK: "In you go - it's yours!" | (the same) |

In the usability test of 12 Dec 2026, three of five first-hour players misread "Keep it" as being told to keep the key they had just handed over. Jo said "Keep what? I just gave it to you.", Pat said "keep the key I just handed over?" and Leo said it "made me think I was keeping the key". The line now says what is theirs, the house, and where the cushion was: on its step. It has eight words with his name, which is the cap `hub/firstHourWords.test.ts` holds the first two missions to. The report's own suggestion, "The house is yours. This was on the step.", has ten.

| | Before | After |
|---|---|---|
| Laptop, 1280x720 | ![](before-laptop.png) | ![](after-laptop.png) |
| Phone, portrait | ![](before-phone.png) | ![](after-phone.png) |

The pictures were taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=2 --window=1280x720` and `--phone=portrait`, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). Every check passed in all four runs.
