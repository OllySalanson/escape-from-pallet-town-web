# Who hunts you: LORELEI

Three rounds of new players asked who LORELEI is, and the game never said. One was caught four times and
asked "Is that one with them?" (22 Dec 2026).

**When LORELEI finds you, you feel "oh no, it's LORELEI", and tell a friend "the ice one is the worst".**

![Before on the left, after on the right](lorelei.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| 412x915 | 375x667 |
| --- | --- |
| ![](after-412x915.png) | ![](after-375x667.png) |

## The first time, and every time after

**The first time ever that LORELEI sees you** you are standing behind them, as you were before. Ice runs
along the ground from their feet to yours. It gets there, the picture jumps, and there is a face and a
name. It takes as long as it always did, any key still ends it, and nobody says a word. Back in your own
shoes, the ice is still there on the ground, melting.

![](back-1280x720.png)

**After that you know who it is before you see them.** Ice creaks, and frost comes in from the side of the
screen they are on. It never stops you.

| LORELEI is over there, on the left | LORELEI has seen you |
| --- | --- |
| ![](near-1280x720.png) | ![](seen-1280x720.png) |

## Not with them, and worse than them

If TEAM PLANET see a hunter coming they drop what they took and run from the hunter, not from you.

![TEAM PLANET see LORELEI](planet-1280x720.png)

## At home

If LORELEI beats you, the card says whose SHELLDER that was, with the same face and the same name.

| Before | After |
| --- | --- |
| ![](card-before-1280x720.png) | ![](card-after-1280x720.png) |

| 412x915 | 375x667 |
| --- | --- |
| ![](card-412x915.png) | ![](card-375x667.png) |

And if you get out with LORELEI right behind you, it is their face that says so.

| Before | After |
| --- | --- |
| ![](tail-before-1280x720.png) | ![](tail-after-1280x720.png) |

## The three ways in

| The screen freezes over | You look out through the glasses | The ice comes along the ground |
| --- | --- | --- |
| ![](idea-frozen.png) | ![](idea-glasses.png) | ![](idea-ground.png) |

The ground won. It is the only one where the cold comes for *you*. Both of you stay in the picture the
whole way, and it still makes sense when you are back on the map, because it is lying there. A screen
frozen over hides the two people it is about, and the glasses cover the view.

## How they were made

On GitHub's machines, from the branch:

```
WHO=lorelei node tools/playtest/feel/clip.mjs <build> <out> --moment=hunterEyes [--device=portrait|small] [--slow=6]
WHO=lorelei MET=1 FROM=71,158 STROLLS=1 node tools/playtest/feel/clip.mjs <build> <out> --moment=hunterEyes
node tools/playtest/feel/loop.mjs docs/screens/who-hunts-you/lorelei <before>/hunterEyes <after>/hunterEyes
node tools/playtest/planetSighting.mjs <url> <out> --mission=1 --hunted --seed=7
npx vite-node tools/playtest/lossReports.ts <reports> && node tools/playtest/lossFrames.mjs <url> <reports>/hunter.json <out>
node tools/playtest/resultMoment.mjs <build> <out> --window=1280x720
```

`MET=1` is a save that has had its first time. `--slow=6` plays it on a machine six times slower and
prints what each frame cost.
