# Oak's short walk, missions 3 to 14

The guided-missions plan, step 11, section 7: from the third mission on, Oak's walk
round is optional and quick. He meets the player at the rail with "Come and see!",
and they can follow him or go their own way.

**The feeling:** home with somebody's lost thing, the player is met at the door
like it matters. They walk it round to its owner, watch their bit of the harbour
light up, and tell a friend: "Oak walks you round and you see the place come back."
By the tenth time it is one button to skip.

## Before

Home with OAK'S PARCEL, nobody met the player. They walked out of the hall alone,
the camera swung away to show the lab waking from far off, and BROCK waited at the
next cloud's edge for the player to happen on him.

| the lab wakes, seen from afar | their own again, alone |
|---|---|
| ![](before-1-out-alone.png) | ![](before-2-their-own-again.png) |

## After: the walk

Oak waits at the rail and says "You found OAK'S PARCEL! Come and see!" Out they go
behind him to the parcel's keeper: here that is Oak himself, so it is handed to him
beside them. The lab wakes from where they stand. He walks them on to BROCK, who
says what he wants in his own two boxes, MISSION 4's ribbon comes down, and Oak goes
home through his own lab's door ("I'll be in my lab. Come and see me!"). It is the
same walk for every mission to the fourteenth, which has nobody left to walk on to.

| come and see | out behind him | handed over | the next ribbon | Oak goes home |
|---|---|---|---|---|
| ![](after-1-come-and-see.png) | ![](after-2-out-with-oak.png) | ![](after-3-handed-to-oak.png) | ![](after-4-the-next-ribbon.png) | ![](after-5-oak-goes-home.png) |

## After: your own way

Gone since 22 Dec 2026: ESC has the two of you run (`docs/screens/out-too-soon/`).

While they walk, the hint line says `[ESC] YOUR OWN WAY`. Pressing it, Oak stops,
turns to them, says "Off you go, then! I know the way." and walks home. The piece
wakes as it always did, and the thing is handed over at the keeper's own door.

| the key named | off you go |
|---|---|
| ![](own-way-1-named.png) | ![](own-way-2-off-you-go.png) |

## After: a keeper at the end of a narrow path

Bill's quay and the promenade by THE BATTLE ARENA are one tile wide where their
keepers wait, so the line of three across the path had nowhere to stand, and the
walk was quietly skipped. Now the partner stands behind the player along the path,
and Oak waits as near as leaves the way in clear (`planEscort`, `OAK_STANDS_OFF`).
`oakEscort.test.ts` walks every keeper from the third to the last, and on to the next.

| Bill takes the OLD AMBER | MISSION 7 at THE BOUTIQUE |
|---|---|
| ![](quay-1-bills-amber.png) | ![](quay-2-mission-7.png) |

## The beta's saves start again

Every game saved before the mission ladder starts again from the very beginning,
once (`save/betaReset.ts`). The player's name, settings and maps stay.

| a beta save | the same browser, after |
|---|---|
| ![](reset-before.png) | ![](reset-after.png) |

## Scorecard

| check | before | after |
|---|---|---|
| Somebody meets the player home with a mission's thing (3 to 14) | no | Oak, at the rail |
| The thing is handed over where its piece wakes | at the keeper's door, later | there, watched |
| The next mission is given in person, with its ribbon | no | yes |
| The walk can be skipped | nothing to skip | ESC, named on the hint line |
| Every keeper from 3 to 14 can be walked to | - | yes, the narrow quays included |
| Oak goes home to his lab once it is awake | - | yes |

Benchmarks: FireRed's own Oak walking the player to his lab (a short escorted walk
that ends in a gift), Animal Crossing's Tom Nook calling the player over as a new
building opens (the moment is shown in person, then the player is free), and Hades'
House contractor (the change is seen in the room, never only in a list).

Rejected: Oak walking every tour in full, as for missions 1 and 2 (the tenth time
would be a chore, and the plan asks for quick); a "follow Oak?" yes/no box at the
rail (a question before every homecoming is an interruption; walking off is the
answer); no Oak at all from mission 3 (the person handing over is what makes the
piece waking mean something).

## How these were made

Against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`)
served by `vite preview`, the "before" from `origin/main` at `dab041e91`:

    node tools/playtest/oaksTour.mjs <url>/ <out> --mission=3 [--before]
    node tools/playtest/oaksTour.mjs <url>/ <out> --mission=6

The reset pictures are a plain build (`npx vite build --base=/`), a fixture save
seeded with the reset's mark taken away, and the page loaded again.
