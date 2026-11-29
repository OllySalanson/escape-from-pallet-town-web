# The flight recorder, proved on the crate that flashed

The captain's bug of 29 Nov 2026: walked onto a cache with the arrow held, the
search opened and the held arrow shut it again, so the crate flashed and the
player walked on past it (fixed by #1075). Nobody could reproduce it from a
description. This is the recorder catching it and a replay showing it again.

1. **Played** (`1-played-held-arrow-before-fix.png`): a dev server of the commit
   before #1075 (`3eb18928`) with the recorder put on top of it, played as a
   player plays at the display's own rate - deployed, stood still, then walked
   onto VILLAGE PUMP holding the arrow the whole way and a beat after. The
   search opened and shut and the player ended four tiles past the pump.
2. **Sent** (`2-feedback-panel.png`): F, a line, SEND. The panel is as it was;
   the last two minutes went with the message as `recording.json.gz`, to
   `tools/feedback/standIn.mjs` (a local stand-in for the project - nothing
   reached the real one). The recording holds `Search opened: VILLAGE PUMP`
   and `Search shut: VILLAGE PUMP` in the same frame, 19 ms apart.
3. **Collected**: `tools/feedback/collect.mts` against the stand-in wrote the
   message's folder with `recording.json`, and handed one line to a stand-in
   note script (`--note-with`), without the player's words.
4. **Replayed** on the same pre-fix build (`replay-before-fix.txt`): from the
   recording's last keyframe where the game stood still, 110 frames and 25
   inputs, the search opened and shut in one frame again - THE PROBLEM APPEARS.
   The replay drifted from the recording at frame 64 (a step ended a frame
   apart) and reached the pump 17 frames sooner, and still showed the fault.
5. **Replayed on the fix** (this branch, which has #1075;
   `replay-after-fix.txt`): the same recording opens the search and it stays
   open until the next press walks away - the problem does not appear.

Made with:

```
node tools/playtest/flightRecorderProof.mjs <dev server url> <out dir>
node tools/playtest/replay.mjs <dev server url> "<out dir>/collected/<date> <tag>" --out=<dir>
```

The recorded page ran at about ten frames a second on a loaded machine: the
recording keeps the frames the game had, so the replay steps those same
frames, not the display's.
