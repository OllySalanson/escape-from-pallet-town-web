# SETTINGS is a place with the settings in it (23 Dec 2026)

It was a page of rows with ON at the end of each. Now each thing you can change is a thing on the
ground round you, and pressing it changes it: the radio goes quiet and your partner stops dancing, a
name comes up over the POKéMON CENTER, the telly's picture fills its glass.

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

![One press and the music stops, and so does your partner](radio.gif)

| Sound off, names on | On a raid |
| --- | --- |
| ![](after-1280x720-off.png) | ![](after-1280x720-raid.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

| Over the title | In a fight | On its side |
| --- | --- | --- |
| ![](after-1280x720-title.png) | ![](after-1280x720-fight.png) | ![](after-915x360.png) |

Made on GitHub's machines from this branch, the before pictures from the `main` it was started on:

```
node tools/playtest/filmOnline.mjs <driver> <out dir> --before
```

where the driver plays `tools/playtest/settingsRoom.mjs` at `--window=1280x720`,
`--device=portrait`, `--device=small` and `--device=landscape`, with `--before` for the build from
before, and `--moves` for the film.
