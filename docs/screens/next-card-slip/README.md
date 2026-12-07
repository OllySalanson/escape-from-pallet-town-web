# The next thing is a slip off Oak's board

When a raid gets out, the result stage points at what to do next: the next
mission, job, gym or landing. That card should look like the thing it points
to. Every job and mission lives on Oak's cork board as a slip of his paper, so
the card is now one of those slips.

## A mission (the first raid home, 1280x720)

![Before and after: the result stage of a new save's first raid, NEXT MISSION in the bottom left](before-after-mission.png)

![The card, before above and after below, at twice size](before-after-mission-close.png)

## A job

![Before and after: a raid's result stage with YOUR SECOND JOB, THE CASE](before-after-job.png)

![The card, before left and after right, at twice size](before-after-job-close.png)

![On a phone at 390x844, a mission home over a catch with a job next: before left, after right](before-after-phone.png)

Before, it was a white card with a gold strip across its head, a gold shadow
and its name in italics. That was a web page's card. Nothing else on the stage
looked like it: the numbers stand on wood plates and the mission on Oak's red
ribbon.

After, it is the board's own slip (`.cork-slip`): his cream paper with an
ink line and a soft shadow down and to the right, a red drawing pin through
the top for work, and his red wax seal when it is a mission, as the board seals
one. What kind of thing it is sits in the board's soft ink, the name is upright
in the board's dark ink, and the where is under it, all centred as a slip's
are. The words are unchanged.

## What changed

- `ExtractionScene.nextCardMarkup` puts the board's pin, `.cork-pin` (sealed,
  `is-seal`, for a mission), at the top of the card.
- `style.css`: `.moment-next` is drawn as a `.cork-slip`, its paper in
  `::before` under the pin's head. The board's paints (`--cork-line`,
  `--cork-paper`, `--cork-soft` and the rest) are declared once for the board
  and the card together.
- The stage's tight steps are untouched. The name was already upright there,
  and is now upright everywhere.

## How it was made

`?testmode=pixels` builds of `main` (before) and this branch (after).
`tools/playtest/resultMoment.mjs <build> <dir> --window=1280x720` shot the
job card on the haul stage. On both builds every one of its seven stages fits
at full size, at 1280x720 and with `--phone=iphone`. The mission card is
`tools/playtest/firstRaid.mjs --window=1280x720 --shots --catch` on a cleared
save: a new save's first raid, played home with JOY'S MEDICINE BAG, settled.
