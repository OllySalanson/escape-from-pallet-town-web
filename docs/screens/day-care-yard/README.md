# THE DAY-CARE is his fence (23 Dec 2026)

It was a list headed WHO STAYS?, with a cut-out of his pen over it and a card of sums beside it. Now
everybody you have at home comes up to his fence, and whoever you press goes over it to his DIGLETT
and ODDISH.

![Two along to PIDGEY, one press, and it turns round and goes over the fence to his own two](film.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| Over it, with his own two | Back in his yard | He will not take this one |
| --- | --- | --- |
| ![](after-1280x720-in-the-pen.png) | ![](after-1280x720-left.png) | ![](after-1280x720-fainted.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

| Twenty-two at home, 1024x768 | A phone on its side |
| --- | --- |
| ![](after-1024x768-twenty-two.png) | ![](after-915x360.png) |

Made on GitHub's machines from this branch, the before pictures from the `main` it was started on:

```
node tools/playtest/filmOnline.mjs <driver> <out dir> --before
```

where the driver plays `tools/playtest/dayCareYard.mjs` at `--window=1280x720`, `--device=portrait`,
`--device=small` and `--device=landscape`, with `--home=22` for the crowd, `--before` for the build
from before, and `--moves` for the film.
