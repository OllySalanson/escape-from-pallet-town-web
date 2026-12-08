# HOME and DONE are a rubber stamp, not a label

**The feeling:** when Joy's bag comes home, the ribbon Oak gave the mission on gets stamped HOME, the way a real rubber stamp comes down on a paper. The player feels the thump of a job done, and tells a friend "it actually stamps it".

Before, HOME was the word in a cream box with a red line round it. It was one flat red, square and clean like a web badge, and it sat on the ribbon's right tail with the tail's fork poking out from under it. A banked job's DONE in the full report was the same box. Of the first missions, the brief said "stamps and ribbons that look pasted on". This was that stamp.

Now both are a rubber stamp's impression, drawn in pixels by `src/game/ui/inkStamp.ts`:

- the word in the game's own 12px letters (`bakedGlyphs.ts`), so it is the same HOME every box sets;
- a thick outer rule and a thin inner one, a pixel apart, as a rubber stamp's border is cut;
- inked on a cream slip with a one-pixel shadow down and right, so it lies *on* the ribbon rather than being cut into it;
- the ink thinning towards the top right, where the hand pressed least. The thin ink uses the game's ordered dither, a sixteenth at a time, as every glow in it is. Only the rule thins: the word stays whole, so it reads at a list row's size;
- struck as Oak's mission stamp is struck (`base/missionStamp.ts`): held at twice its size, then down a pixel too far, then back. Three frames, each a whole size.

On the result stage the stamp now sits in the ribbon's row, over its right tail and the plaque's edge. The tail is covered whole, the two are centred together, and on an upright phone the stamp sits inside the stage where the old box ran to its edge.

## Result stage, 1280x800

| Before | After |
|---|---|
| ![](before-stage.png) | ![](after-stage.png) |
| ![](before-stage-close.png) | ![](after-stage-close.png) |

## Result stage, upright phone (412x915)

| Before | After |
|---|---|
| ![](before-phone.png) | ![](after-phone.png) |

## Full report: a mission home, and a job banked

| Before | After |
|---|---|
| ![](before-report.png) | ![](after-report.png) |
| ![](before-report-close.png) | ![](after-report-close.png) |
| ![](before-job.png) | ![](after-job.png) |
| ![](before-job-close.png) | ![](after-job-close.png) |

## The strike

| Held up, twice its size (20ms) | Down (150ms) |
|---|---|
| ![](strike-held.png) | ![](strike-down.png) |

## What was tried and dropped

- **Turned a few degrees, as a hand sets a stamp.** A turned box of pixels either smears (CSS `rotate`) or breaks into steps. A three-shear turn keeps every pixel, but at 5 to 8 degrees the slip came out sliced and the M of HOME broke across a step. It looked glitchy, not hand-made. FireRed never turns its art, so the stamp stays square to the grid.
- **Ink straight on the ribbon, with no slip.** Red ink vanishes on the crimson plaque, and cream ink over the cream name was unreadable and covered BAG. A stamp needs something to be inked on.
- **Over the plaque's bottom-right corner**, as an approval stamp goes on a document. On a long name it covers the last word.

## How they were made

`tools/playtest/resultMoment.mjs <build dir> <out>` (and `--phone=portrait`) for the stage, and `tools/playtest/resultShots.mjs <url> <out> --only=mission,escaped` for the full report. Both were run against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). The strike frames come from a scratch copy of `resultShots.mjs` that strikes the stage's stamp again and pauses its animation at 20ms and 150ms. The close-ups are the same pictures cropped and scaled up by whole pixels.
