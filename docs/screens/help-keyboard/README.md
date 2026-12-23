# HELP is a keyboard as big as a room (23 Dec 2026)

It was cards of every key there is, wherever you were. Now your own keyboard is laid on the ground in
front of you: the keys that do something where you are stand up out of it with what they open sat on
them, and your partner jumps on whichever you press.

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

![Your bag, your team, the map, a few steps, and a tune](tune.gif)

| On a raid, O pressed | Over the title |
| --- | --- |
| ![](after-1280x720-raid.png) | ![](after-1280x720-title.png) |

| In a fight | 1024x768 | 1920x1080 |
| --- | --- | --- |
| ![](after-1280x720-fight.png) | ![](after-1024x768.png) | ![](after-1920x1080.png) |

A phone has no HELP: its keys are the buttons under the game, with their words on them.

Made on GitHub's machines from this branch, the before pictures from the `main` it was started on:

```
node tools/playtest/filmOnline.mjs <driver> <out dir> --before
```

where the driver plays `tools/playtest/helpRoom.mjs` at `--window=1280x720`, `1024x768` and
`1920x1080`, with `--before` for the build from before, and `--moves` for the film.
