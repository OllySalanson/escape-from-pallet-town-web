# The rail: no snapping, the pit invites, and the player peeks over

The captain, 28 Nov 2026, of the rail lean from #990: "It just snaps from one
place to another too much ... snaps out, snaps in, snaps out, out, in, out, in,
and it makes shuddery effects." Contest portal-1 tried three ways to show off
the portal; on 29 Nov he picked the peek, with the glow as its invitation.

Taken with `tools/playtest/railCamera.mjs --raided --clip` against test-mode
builds of `main` (6b0ae1d4) and this branch at 1200x768: each strip is twelve
frames a fifteenth of a second apart, walking along the rail round the
south-east curve; each chart is how far out over the pit the view stands, every
frame, once round the whole rail (up is further out).

| | before | after |
|---|---|---|
| round a curve | `before-curve.png`: the player jumps about the screen | `after-curve.png`: steady |
| once round, every frame | `before-ring-chart.png`: a saw on every curve (99 turn-rounds) | `after-ring-chart.png`: a smooth line (0) |
| holding the key towards the pit | | `after-peek.png`: the view glides out, the steps open up, and glides back |
| stood at the rail | | `after-glow.png`: light thrown up out of the pit over the walkway, the stone round the player a step darker |
