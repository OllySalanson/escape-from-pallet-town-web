# What the raid walked past, on the result card

> **Taken off since (12 Dec 2026).** The captain asked for nothing a raid walked past to be shown at all, so the win card and the full report no longer say it. See `docs/screens/no-left-behind/`.

**When** the result comes up, **the player feels** the itch of what they left on the ground, **and tells a friend** "I got out, but I left ₽75 and a TM lying there".

## The problem

Every raid on the vale has a stake, and the first raid's is ₽75 beside JOY's bag. A newcomer walks straight out past it, and the only place that said so was the last line of the FULL REPORT, "Left behind: ₽75", which a newcomer never opens. The card they do see showed what came home and nothing else, so walking straight out looked like the whole game. The first-session critic's round 5 (9 Dec 2026) ranked this the next thing to fix: the stake read as treasure, and priced where the player looks.

## The change

A raid that got out now carries what it saw and walked out past as things (`ExtractionReport.leftBehind`, from `prizesLeftBehind()`), not only as a line of words. The result card stands them beside the haul as empty cells (`ResultMoment.left`, at most `LEFT_SHOWN`, two). Each cell has its picture greyed and faint and its amount on its corner. There is no sunk square, so nothing is in them. They rise into place once the haul is in, as the row they stand in did, and there are no words. The full report still says "Left behind: ₽75". Most raids walk past nothing, and then nothing is drawn.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| The first mission home: ₽32, HOME and the clock. | The same, with TM28 DIG and the ₽75 greyed beside HOME. |

On the narrowest phone the row still fits on one line:

![](after-narrow-phone.png)

## How it was made

`tools/playtest/resultMoment.mjs` on a test-mode build of each side, case `mission`, which now walks out past TM28 DIG and the ₽75 as the first raid most often does. Before is main at cf4723b71, at 1280x800. After is this branch, at 1280x800 and `--phone=narrow` (360x740). The driver now fails any two things in that row drawn over each other, checked 300ms after the haul is in and again once it has settled, and fails a raid whose walked-past prizes are not shown. On main's build that last check is the one fault, as it should be.

The first version stamped the cells down from half as big again, the way a new level comes in. While they shrank, they stood over HOME and the clock, and `firstRaid.mjs`'s shot 300ms after the stow caught them there. They now rise in their own column, and the mid-play check above is what holds it.
