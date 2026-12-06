# Who is speaking, and lines in the game's voice

The first-missions hunt (6 Dec 2026), and the missions tester's list:

- At THE RAID ARENA's rail, BLUE's lines and Oak's beside them were named, but
  the one that sets the walk off was not: "Let's get CHARMANDER seen to..." and
  "You found the KEY! Come on!" read as a narrator. Every line Oak says at the
  rail is named now, and the key's says what it is and where they are off to:
  **OAK: "The BOLTHOLE KEY! Come on - let's give it back."** From mission 3 on,
  **OAK: "Splendid, OAK'S PARCEL! Come on, this way!"**, not "Come and see!".
- **OAK: "I'll nap at the rail till my lab turns up!"**, after the POLICEMAN
  asks for his key, was a joke nobody was in on. Now **OAK: "I'll be up at the
  rail. Mind that MEOWTH!"**
- Back from the MEOWTH's fight: **"The MEOWTH has given up MEOWTH'S HOARD, and
  THE BOLTHOLE KEY it was sitting on!"** read as a report. Now **"With the
  MEOWTH gone, MEOWTH'S HOARD is open! The BOLTHOLE KEY is right there."**
  (`guardBeatenLine`, every guard).
- BLUE catching up: **"You get EEVEE. SQUIRTLE's for when time's up!"** Now
  **BLUE: "EEVEE's plenty for you. Stay past time, you'll meet SQUIRTLE!"**

| | Before | After |
|---|---|---|
| The rail | ![](before-rail.png) | ![](after-rail.png) |
| The key home | ![](before-key.png) | ![](after-key.png) |
| Oak goes back | ![](before-back.png) | ![](after-back.png) |
| The hoard | ![](before-hoard.png) | ![](after-hoard.png) |
| BLUE | ![](before-blue.png) | ![](after-blue.png) |

The after picture at the rail is taken as the line types out.

Made on `VITE_EPTW_TEST_MODE=pixels` builds at `?testmode=pixels`, before on
`main` with #1287 and after on this change: `tools/playtest/firstRaid.mjs <url>
<dir> --shots --catch --home --window=1280x800` (now picturing the hunter's
words, `the-hunter-says`), `tools/playtest/keyRaid.mjs <url> <dir>` (now
picturing the hoard's line, `the-hoard-open`) and `tools/playtest/oaksTour.mjs
<url> <dir> --mission=2`. Both drivers pass every check on this change.
