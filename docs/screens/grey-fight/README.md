# BLUE comes out of the grey, and the grey comes with him

At 0:00 the colour goes out of the valley, and BLUE walks out of it and wants his fight. It used to be fought on bright green grass under a blue sky. Now the field is as grey as the valley was, and the two Pokémon, their HP and the buttons are the only colour left.

Today's game is on the left, this change on the right.

![Today's game on the left and this change on the right: BLUE reaches the player in a grey valley and the fight opens. On the left the field turns green, on the right it stays grey](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720, at dusk | ![](laptop-before.png) | ![](laptop-after.png) |
| Laptop, at noon | ![](noon-before.png) | ![](noon-after.png) |
| Phone, 412x915, at dusk | ![](portrait-before.png) | ![](portrait-after.png) |
| Small phone, 375x667, at night | ![](small-before.png) | ![](small-after.png) |

## How these were made

A test-mode build of `main` and one of this change, a step at a time, on GitHub's machines (`tools/playtest/filmOnline.mjs`):

    node tools/playtest/feel/clip.mjs <build> <out> --moment=timesUpBlue [--window=1280x720|--device=portrait|small]

`TZ=` in front of it names the hour, such as `TZ=Etc/GMT-3`.
