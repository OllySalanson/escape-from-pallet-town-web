# A short drop: Oak says it once, and never that the compass points there

A free-play POKé BALL RUN, picked on purpose with no Poké Balls in the chest. These are the boxes the raid opens on.

- `before.png`: `OAK: Take 2 Poké Balls to my box. The compass points to it.` The next box said: `You are still short 2 Poké Balls for this job's drop. Until you have them, the compass passes it by.` So one compass was described two ways, and the second box was in a voice the game uses nowhere else.
- `after.png`: `OAK: Take 2 Poké Balls to my box.` and then `OAK: You're 2 Poké Balls short, though! Find them on the way, and the compass will point to it.`

When the pack can fill the drop, the landing is unchanged: `OAK: Take 2 Poké Balls to my box. The compass points to it.`

Made with `node tools/playtest/shortDelivery.mjs <test-mode pixels build> <dir>`. Each picture is that run's `03-the-landing-says-so.png`: `before.png` from a build of `main`, `after.png` from a build of this branch. In the before run, the save had not made its first catch, so the chip shows the PIDGEY's ball.
