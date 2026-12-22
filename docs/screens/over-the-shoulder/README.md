# The moment before a jump, over your shoulder

Olly, 22 Dec 2026, of the card that opened at THE RAID ARENA's rail: "the jump card at the moment is ...
absolutely terrible." Shown three ways to do it, Olly picked this one:
"I really like the over your shoulder way, do the over the shoulder way."

Walk up the red carpet and through the gate, and the view comes round behind you. The whole vale is
laid out below to the horizon, as much of it as you have walked. Your team hops up on to the edge
beside you, one by one. One small friend rides on your cap. A little house stands over whoever comes
home whatever happens. Press JUMP, and everybody goes.

**When the gate swings open and your little team lines up at the edge of the world with you, you feel
dread and love at once, and tell a friend "my Pidgey rides on my cap when we jump".**

## What it looks like

| Before | After |
| --- | --- |
| ![](before-first-1280x720.png) | ![](after-first-1280x720.png) |
| ![](before-third-1280x720.png) | ![](after-third-1280x720.png) |
| ![](before-twentieth-1280x720.png) | ![](after-twentieth-1280x720.png) |

A first jump, a third and a twentieth. On a first jump TEAM PLANET's ship, with the town's things still going
round it, hangs in the sky past the light: the one thing out there to go after. It drops into the cloud ahead
of you as you leap.

| 375x667, before | After | 412x915, before | After |
| --- | --- | --- | --- |
| ![](before-third-375x667.png) | ![](after-third-375x667.png) | ![](before-third-412x915.png) | ![](after-third-412x915.png) |

| Night | Over they all go |
| --- | --- |
| ![](after-night-1280x720.png) | ![](after-leap-1280x720.png) |

## What went off the screen, and where it is now

| On the card | Now |
| --- | --- |
| Where you land | The name at the top, and a gold light standing on the place itself |
| What the raid is for | Oak's red ribbon, or a plain plate for a job, pinned to where it is |
| Which sky, and the clock it leaves | The corner, from your third raid |
| Who comes, and who is hurt | They are stood beside you, with their HP over anybody hurt |
| What a lost raid takes | The little house over whoever is safe, and the AT RISK and SAFE stamps as you jump |
| Who hunts you, and how hard | On the hall's far floor before a jump, and falling past you in it |
| What a job pays | Oak's board, where jobs are pinned with what each one brings |
| A job too long for the raid's clock | A red strip under the place's name, as a pack with no Poké Ball in it is |

## How the pictures were made

`tools/playtest/overTheShoulder.mjs <url> <dir> --at=first,third,twentieth --sizes=1280x720,small,portrait`
against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), its `3-at-the-edge` and
`7-leap` pictures; the night is `--at=twentieth --hour=22`. The old card is the same saves on `main`'s build.
