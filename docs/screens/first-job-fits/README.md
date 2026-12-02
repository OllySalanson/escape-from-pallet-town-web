# The first job fits the raid

The veteran playtest of 2 Dec 2026 found the rim offering LINE SURVEY first,
needing 5:54 of a 5:00 raid, every time. A SEALED DISPATCH needing 2:58 was one
press away. The Gym Guide said "Nothing on the board fits one raid today" next
to it, five boxes into a ten-box talk.

| | Before (`main`) | After |
| --- | --- | --- |
| The rim's first job | ![](before-rim-job.png) LINE SURVEY, LONGER THAN THE RAID, 5:54/5:00 | ![](after-rim-job.png) SEALED DISPATCH, 2:58/5:00 |
| The Gym Guide, box 5 | ![](before-gym-guide-nothing-fits.png) box 5 of 10: nothing fits | ![](after-gym-guide-todays-job.png) box 5 of 5: today's job is SEALED DISPATCH |
| Spoken to again, last box | ![](before-gym-guide-again-last.png) box 6 of 6: the job and all five boxes on MISTY | ![](after-gym-guide-again-last.png) box 3 of 3: the job, the gym and one tip, a different tip each raid |

His first talk, word for word:

- Before: the four survey-stake boxes; "Nothing on the board fits one raid
  today. Raid for what the vale holds!"; then the next gym, the level to train
  to, MISTY's rain, where to catch PIKACHU, and practising in the hall.
- After: the four survey-stake boxes; "Today's job: SEALED DISPATCH. It pays 2×
  Linen roll and a Lv 8 Mankey, waiting at base." The gym waits for a talk with
  no news in it.

The NEW LANDING card on the result screen said "Walk to it on a raid, and you
can land there next time", which the playtest read as a promise. It now says
what to do: "Stand on its mark in a raid to land there".

## How to make them again

Build in test mode (`VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web`),
serve it with `python3 -m http.server` from `<dir>`, start the WSL Chromium,
then:

```
node tools/playtest/firstJob.mjs <url>?testmode=pixels <out> --port=<cdp>
```

It loads `src/game/save/realSave.newcomer.fixture.json`, talks to the Gym Guide
twice with a picture of every box, then opens the rim in THE RAID ARENA's hall.
On `main` it fails six checks; here it passes them all.

Later the same day the Gym Guide stopped reading the board out at all, and has
one line on the raid just had instead (`docs/screens/door-man/`), so
`firstJob.mjs` now checks the rim alone.
