# FEEDBACK is a letter, and a PIDGEY takes it (23 Dec 2026)

SAM sees a MACHOP walk through a wall and presses `feedback plz`. They got a brown form: a white box, a
row for the picture, a row for the save, a row for everything else, and SEND.

Now it is a letter on a desk. The game's own picture of the MACHOP is already clipped to the corner of it.
SAM writes on the lines, or says it to the tape recorder, and a PIDGEY stands at the edge of the desk
waiting. SEND folds the letter up, and off it goes across the game with it.

![A letter is written, folded, and a PIDGEY flies off across the raid with it](film.gif)

| | Before | After |
| --- | --- | --- |
| Written, in a raid | ![](before-1280x720.png) | ![](after-1280x720.png) |
| Every line that goes with it | ![](before-1280x720-lines.png) | ![](after-1280x720-lines.png) |
| Sent | ![](before-1280x720-sent.png) | ![](after-1280x720-sent.png) |

| Small phone, before | After | Something on the tape | Tall phone |
| --- | --- | --- | --- |
| ![](before-375x667.png) | ![](after-375x667.png) | ![](after-375x667-tape.png) | ![](after-412x915.png) |

| A phone on its side | 640x480 | It did not get there |
| --- | --- | --- |
| ![](after-915x360.png) | ![](after-640x480.png) | ![](after-1280x720-returned.png) |

- What goes with it is lying on the desk: the picture under the clip, and the cartridge with the save in.
  Pressed, each is left out and goes pale; pressed again, it is back.
- The receipt is everything else that goes, every line, before it goes.
- Nothing it says has changed but who carries it, and nothing it does: the same letter reaches the same lab.
- Where it cannot go yet, PIDGEY is still stood there, with a corner of it in its beak.

Made on GitHub's machines from this branch, the before pictures from the `main` it was started on:

```
node tools/playtest/filmOnline.mjs <driver> <out dir> --before
```

where the driver plays `tools/playtest/feedbackLetter.mjs` at `--window=1280x720 --raid`,
`--window=640x480`, `--window=1024x768`, `--device=small`, `--device=portrait`, `--device=narrow`,
`--device=landscape` and `--device=narrow-landscape`, with `--before` for the build from before, and
`--moves` for the film. What it sends goes nowhere.
