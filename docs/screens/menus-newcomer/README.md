# The menus say AT RISK and SAFE, and moves in FireRed's words

The captain, playing as a new player on 1 Dec 2026, could not read "safe in
the locker". The first jump now shows AT RISK and SAFE as a picture, and the
raid report says them too, but YOUR THINGS (B) still put LOST ON A WIPE over the
pack and KEPT over the locker. A move's line said PHYSICAL or SPECIAL, POW and
ACC, which FireRed never shows.

| Before | After |
|---|---|
| ![before](before-things.png) | ![after](after-things.png) |
| ![before](before-teach.png) | ![after](after-teach.png) |

## Every line changed

| Where | Before | After |
|---|---|---|
| YOUR THINGS, the pack's heading | LOST ON A WIPE | AT RISK |
| YOUR THINGS, the locker's heading | KEPT | SAFE |
| Teach a move, the disc's move | PHYSICAL · POW 60 · ACC 100 · PP 20/20 | POWER 60 · ACCURACY 100 · PP 20/20 |
| A new move to learn, each move card | SPECIAL · POW 40 · ACC 100 · PP 25/25 | POWER 40 · ACCURACY 100 · PP 25/25 |
| A move card, a move that does no damage | STATUS · POW - · ACC 100 · PP 40/40 | NO DAMAGE · ACCURACY 100 · PP 40/40 |
| A Pokémon's card, a move pointed at | FIRE · SPECIAL · POWER 40 · ACC 100 · PP 21/25 | FIRE · POWER 40 · ACCURACY 100 · PP 21/25 |
| A Pokémon's card, a move that does no damage | NORMAL · STATUS · NO DAMAGE · ACC 100 · PP 30/30 | NORMAL · NO DAMAGE · ACCURACY 100 · PP 30/30 |
| The fight's move panel, a move that does no damage | NORMAL · STATUS · PP 40/40 | NORMAL · NO DAMAGE · PP 40/40 |

## How it was made

`tools/playtest/yourThings.mjs <build> <out> --window=1280x800` on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this branch
(after): its first and third pictures.
