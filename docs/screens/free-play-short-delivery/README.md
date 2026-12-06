# A delivery the chest cannot fill

The new-player hunt of 6 Dec 2026 found it after mission 2. Oak's Lab is still under cloud,
so the rail reads one job. The chest held Great Balls and no Poké Balls, and the job it read
was POKé BALL RUN. The jump said the drop would refuse. Then the compass sat on OAK'S BOX
for the whole raid, and said HERE once the player stood at the box.

| | Before | After |
|---|---|---|
| The rail, three jobs banked, Great Balls only | ![](before-rail.png) | ![](after-rail.png) |
| The compass chip at the landing, POKé BALL RUN chosen with no Poké Balls | ![](before-compass.png) (OAK'S BOX, east) | ![](after-compass.png) (the raid's money, north-west) |

The landing still says what the job is, then this:

![](after-landing-line.png)

Made with `node tools/playtest/shortDelivery.mjs <test-mode build url> <out dir>` against a
`VITE_EPTW_TEST_MODE=1` build at `?testmode=pixels`; the before pictures are the same steps on
`main` at 691835126.
