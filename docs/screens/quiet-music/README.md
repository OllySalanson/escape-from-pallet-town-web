# The raid's music knows when to say nothing

The music is still switched off. This is what it will do the day it is switched on.

![How loud the tune is at four moments of a raid, before and now](quiet-moments.png)

Each bar is a tenth of a second of the tune on its own. Hear each with the raid's own sounds:

| | What it does now | Before | Now |
|---|---|---|---|
| You land | You look round for a second and a half, and then it starts | [hear](land-before.mp4) | [hear](land-now.mp4) |
| A hunter sees you, for the first time | Nothing but their own sound | [hear](look-before.mp4) | [hear](look-now.mp4) |
| 0:00 | The tune is taken away and there are only drums | [hear](zero-before.mp4) | [hear](zero-now.mp4) |
| You lose | The black, and then the card, before its tune | [hear](lost-before.mp4) | [hear](lost-now.mp4) |

Every hunter's first look is quiet now, and not only AGATHA's.

At 0:00 the drums are a slow knock with a low drum under it. The knock is there for phones: but for a faint shaker, the other drums are lower than a phone's speaker goes, and without it the tune there was all but switched off.

## How this was made

    node tools/playtest/feel/clip.mjs <test-mode build> <dir> --moment=landing --soundtrack      # LASTS=6000
    node tools/playtest/feel/clip.mjs <test-mode build> <dir> --moment=hunterEyes --soundtrack   # WHO=blue LASTS=7000
    node tools/playtest/feel/clip.mjs <test-mode build> <dir> --moment=lastSeconds --soundtrack  # LEFT=2700 LASTS=9000
    node tools/playtest/feel/clip.mjs <test-mode build> <dir> --moment=loseRaid --soundtrack     # CAUSE=clock LASTS=7500
    node tools/music/soundtrack.mjs <dir>/<moment>-soundtrack.json <out> --styles=B,off --gain=7

The tune on its own is the one less the other, and "before" is played by the tune as it was. It has been measured and not judged: whether it is right is for an ear.
