# The prize's light and the shimmering grass twinkle in whole pixels

The gold light over a raid's prize and the three glints over the shimmering grass both pulsed
by tweening their scale between 1 and 0.6. Phaser drew that literally: the light's two-pixel bars
came out 1.2 pixels wide and its heart 2.4, so between its brightest frames the light shimmered in
part-pixels beside the coin under it, drawn in whole ones. Measured off the frames at 1280x720 (3
screen pixels to a game pixel), main's dim crossbar was 4 screen pixels tall and its heart 7. Now
each light fades as it did, while its arms and heart draw in a whole pixel at a time
(`src/game/world/twinkle.ts`). Its bars are always 6 screen pixels, its heart 12 or 6, and its arms
48, 42, 36 or 30.

| | Main (20b814e45) | This branch |
|---|---|---|
| Prize light, whole screen | ![before](prize-before.png) | ![after](prize-after.png) |
| Glints, whole screen | ![before](shimmer-before.png) | ![after](shimmer-after.png) |

`prize-close.png` is the light at 5x through one pulse, brightest to dimmest, main above and this
branch below. `shimmer-close.png` is five frames of the glints at 3x, main above and this branch
below. The prize is laid afresh every raid, so the two builds show it over a different find.

![prize light close](prize-close.png)
![glints close](shimmer-close.png)

## How they were made

Both builds are pixels test-mode builds (`VITE_EPTW_TEST_MODE=pixels`) played by the AI player at
1280x720. **The prize:** from a save with mission 7 started: CONTINUE, walk to the Raid Arena and
the rim, jump, then eight frames a fifth of a second apart on the landing at MILLBROOK. **The
glints:** from a save with mission 15 started, whose CHARMANDER is level 10, strong enough to be
shown the patch. After the landing the camera was centred on the patch (`shimmerHere()`) for the
picture, because this raid's patch lay off screen. Nothing in the world was moved.
