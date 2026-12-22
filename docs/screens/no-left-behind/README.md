# Nothing you walked past is shown

The captain, 12 Dec 2026, on the win card: "I just don't want to display the
things that you've missed ... don't think we should display them at all".

The win card used to show what a raid saw and walked out past. First it was a
grey cell with a ₽ note on it (`docs/screens/walked-past/`). Then it was the
prize lying on the vale's grass while the player walked past it
(`docs/screens/left-behind-walk/`). Now neither is there. The full report's
"Left behind: ₽75" line is gone too, so nothing in the game names what a raid
missed.

Everything else on the card is the same: the deed, the mission ribbon, the
team, the money, HOME, the clock, Oak's next card and the buttons. The money,
HOME and the clock close up in the middle of their row where the grass patch
stood.

| | before | after |
|---|---|---|
| 1280x720 | ![before](before-1280x720.png) | ![after](after-1280x720.png) |
| phone, 412x915 | ![before](before-phone.png) | ![after](after-phone.png) |

## What went

- The grass patch, the gold light over the prize and the walking figure on the
  card (`ExtractionScene`, `style.css`).
- `ResultMoment.left` and `LEFT_SHOWN`.
- `ExtractionReport.leftBehind`, its gathering `prizesLeftBehind()` in
  `world/loot.ts`, and the "Left behind:" line in the full report.
- The light's numbers go back into `WorldScene`, the only thing that draws them
  now.

`seenPrizeIds` stays. It still chimes a prize once as it comes into view and
keeps the prize chip asking about it.

## How it was made

`node tools/playtest/resultMoment.mjs <test-mode build> <out> --window=1280x720`
and `--phone=portrait`, on builds with `VITE_EPTW_TEST_MODE=pixels`. Before is
`main` at 38495b05a. After is this branch, played with `main`'s copy of the
driver, so the `mission` report still hands the card a TM28 DIG and ₽75 walked
past. That driver's one fault on the after build was "2 things were walked past
and 0 are shown", which is the change. This branch's driver plays all eight
reports with no faults.
