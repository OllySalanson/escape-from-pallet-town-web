# Fresh player: the authored beats, tidied

A brand new player's first two hours on desktop (the fresh-player playtest, 2 Dec
2026) caught six of the game's authored moments saying or showing the wrong
thing. Each pair below is the same moment before and after.

## 10 - Nobody walks into Joy's healing

| Before | After |
|---|---|
| ![A roaming Venusaur stands on top of the cast while Joy heals](10-before-venusaur-in-the-heal.png) | ![The heal with nobody else in it](10-after-no-regular-in-the-heal.png) |

The harbour's regulars are left out of the picture within two steps of anybody
in Oak's walk to Joy while it plays.

## 15 - A second job of the same kind says it is another one

| Before | After |
|---|---|
| ![YOUR SECOND JOB: SEALED DISPATCH, On the rail at the RAID ARENA](15-before-on-the-rail.png) | ![YOUR SECOND JOB: SEALED DISPATCH, Another one, on the rail at the RAID ARENA](15-after-another-one.png) |

Straight after banking a sealed dispatch, "YOUR SECOND JOB: SEALED DISPATCH"
read as the same job again.

## 18 - Oak points at the red line while it is still there

| Before | After |
|---|---|
| ![See the red? said over an empty pit](18-before-no-red.png) | ![The red line still in the pit while Oak names it](18-after-red-line-in-the-pit.png) |

## 19 and 23 - Joy thanks you for her bag first, and a free heal is on the house

| Before | After: thanks first | After: then the heal |
|---|---|---|
| ![Joy asks to heal before a word about the bag: It won't cost your next raid a second](19-23-before-heal-asked-first.png) | ![Our medicine bag! Thank you so much](23-after-thanks-first.png) | ![Shall I heal Charmander? It's on the house!](19-after-on-the-house.png) |

Before, she asked to heal and said goodbye, and only then thanked the player for
the bag they had carried in. And "It won't cost your next raid a second" told a
newcomer about a price they had never been charged.

## 22 - The key goes past the partner to whoever wants a word

| Before | After |
|---|---|
| ![CHARMANDER gave you a big grin! - the partner answered the key meant for the Gym Guide](22-before-charmander-answers.png) | ![The Gym Guide answers: You came back! First raid, and you came home!](22-after-the-guide-answers.png) |

The partner at heel steps between the player and whoever they walk up to. When
that somebody wants a word (a "!", a thought bubble, or the Gym Guide turned to
watch the player), the key is theirs. With nobody wanting a word, the partner
still answers.

## How they were made

- 15, 19, 22 and 23: `node tools/playtest/freshPlayerBeats.mjs <url> <dir>` against a
  `VITE_EPTW_TEST_MODE=pixels` build of this branch, and with `--before` against
  one of `main` before it (399ec5bf), at 1280x800 in the WSL Chromium helper.
  It seeds each save, plays each moment by key presses and checks every claim.
- 10: `tools/playtest/oakToJoy.mjs` (its "shining" frame); 18:
  `tools/playtest/pitReplay.mjs` (Oak's line). Both befores are the playtest's own
  pictures.
