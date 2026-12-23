# THE BATTLE ARENA's counter is its own mat (23 Dec 2026)

SAM walked up to fight somebody and got three pages of brown rows: how, then who, then which three. A first
bout was six presses away, and nobody was to be seen. Now everybody in today is stood along the wall. Whoever
SAM looks at steps out with their three, SAM's three are already on the mat across from them, and one press is
the bout.

![Along the wall, each of them steps out with their three; then two of SAM's change places in the rings](film.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |
| ![](before-1280x720-who-to-fight.png) | ![](after-1280x720-belt.png) |
| ![](before-1280x720-who-goes.png) | ![](after-1280x720-who-goes.png) |

| Three in a row, and he will have SAM | One left out | The cup of the week |
| --- | --- | --- |
| ![](after-1280x720-keen.png) | ![](after-1280x720-one-left-out.png) | ![](after-1280x720-cup.png) |

| Small phone, before | After | Who goes | Tall phone, before | After | Who goes |
| --- | --- | --- | --- | --- | --- |
| ![](before-375x667.png) | ![](after-375x667.png) | ![](after-375x667-who-goes.png) | ![](before-412x915.png) | ![](after-412x915.png) | ![](after-412x915-who-goes.png) |

| 1024x768 | A phone on its side | 1920x1080 |
| --- | --- | --- |
| ![](after-1024x768.png) | ![](after-915x360.png) | ![](after-1920x1080.png) |

TEAM, put right in the same change: RATTATA has fainted, and SAM drags it to the bench all the same. It went
home and nothing was said. `tools/playtest/menuDrag.mjs` drags it there and takes both pictures.

| Before | After |
| --- | --- |
| ![](before-1280x720-team-fainted.png) | ![](after-1280x720-team-fainted.png) |

Made on GitHub's machines from this branch, the before pictures from the `main` it was joined with:

```
node tools/playtest/filmOnline.mjs <driver> <out dir> --before
```

where the driver plays `tools/playtest/arenaMat.mjs` at `--window=1280x720`, `--window=1024x768`,
`--window=1920x1080`, `--device=small`, `--device=portrait` and `--device=landscape`, with `--run=3` for
the BLACK BELT who will fight, `--before` for the build from before and `--moves` for the film.
