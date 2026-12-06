# The move chooser's bar stands at the foot of a phone

When a Pokémon that knows four moves grows into a fifth, the battle opens the
move chooser. Its body was laid out `auto minmax(0, auto) auto`: the four known
moves took only the room they needed. So on a tall phone (360x740 here) the
bar with DO NOT LEARN stood partway down the screen, and under it was a band
of the battle behind the veil, between the bar and the screen's own help lines.

Over a fight the middle row is now `minmax(0, 1fr)` (`src/style.css`,
`.pixel-ui.move-chooser-menu:not(.side-panel) .move-chooser`). The known moves'
board takes the room, and the bar stands at the foot, as it already did on a
desktop window, where the four scroll. Beside the map (a disc read in a raid,
THINGS, THE CHEST) it is unchanged and leaves the map showing below, as the
teaching screen does.

| Before, 360x740 | After, 360x740 | After, a move marked | After, 412x915 |
| --- | --- | --- | --- |
| ![Before](before-360x740.png) | ![After](after-360x740.png) | ![Marked](after-360x740-marked.png) | ![412x915](after-412x915.png) |

Made on the dev server with `?testmode=pixels`, on a phone emulated through
`tools/playtest/phone.mjs` (touch, deviceScaleFactor 3). The driver was a
short temporary one. It starts a wild fight from the title, with a level-24
BULBASAUR one experience point short of 25, knowing VINE WHIP, POISON POWDER,
SLEEP POWDER and RAZOR LEAF. It then taps the pad's OK through FIGHT, the
knockout and the level-up until SWEET SCENT is offered, and taps POISON POWDER
to mark it.
