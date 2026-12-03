# The jobs have plain names

The captain, 3 Dec 2026, of calling Oak and "that whole design of the
objectives": "it's just way too wordy, way, way too wordy." And of the board's
own words on 25 Nov: "ley lines ... What does that mean? No idea." On the design
board he picked the plain names (question 5). This is them, everywhere a job is
named.

| It was | It is | What you do |
|---|---|---|
| LINE SURVEY, of three "survey stakes" | THREE POSTS | Find Oak's three signposts and touch each one |
| SEALED DISPATCH, of a "dispatch case" | THE CASE | Find the blue case and carry it home |
| OUTPOST RESUPPLY, to an "outpost cache" | POTION RUN, POKé BALL RUN | Leave two of them in Oak's box |
| PAST THE WEIR GATE, of a "sealed cache" | BEHIND THE GATE | Fetch Oak's box from behind a boss's gate |

## Oak, as the raid lands

The way home that takes the case was said as a gate's name. It is said as the
thing standing there, which you can see.

| Before | After |
|---|---|
| ![OAK: The compass points to the dispatch case. Only DEER GAP gets it home!](before-case-landing.png) | ![OAK: The compass points to the case. Only one bike can carry it home!](after-case-landing.png) |

## A signpost is drawn as a signpost, and as Oak's

A "survey stake" was drawn as a blue case. It is one of Oak's signposts now, and
is painted red over white, as a Poké Ball is, so it is never taken for the
wooden sign a map already has (there is one a step to its right here). The
plate beside the compass shows the same post. Captions are up because L is held.

| Before | After |
|---|---|
| ![A blue case captioned SURVEY STAKE 1, beside a wooden sign](before-posts-place.png) | ![A red and white signpost captioned SIGNPOST 1, beside a wooden sign](after-posts-place.png) |
| ![Oak's wireless on LINE SURVEY, drawn as a case](before-posts-wireless.png) | ![Oak's wireless on THREE POSTS, drawn as his signpost: "Touch my post!"](after-posts-wireless.png) |

The post, twelve times its size (`scripts/draw-oak-post-icon.mjs`):

![A signpost whose board is red over white with a button on the seam](oak-post-icon.png)

## A delivery

| Before | After |
|---|---|
| ![A box captioned OUTPOST CACHE, NEEDS 2 POKÉ BALLS](before-run-place.png) | ![The same box captioned OAK'S BOX, NEEDS 2 POKÉ BALLS](after-run-place.png) |
| ![OUTPOST RESUPPLY: "Leave 2 POKÉ BALL there!"](before-run-wireless.png) | ![POKÉ BALL RUN: "Leave 2 POKÉ BALLS in my box!"](after-run-wireless.png) |

## On a phone

Played by touch only.

| Upright | On its side |
|---|---|
| ![A phone upright: OAK: Find my three signposts and touch each one.](after-posts-phone-portrait.png) | ![A phone on its side: Oak's wireless on THE CASE](after-case-phone-landscape.png) |

## What did not change

- The cork board in Oak's lab still reads its notices out, in these new words.
  It becomes picture slips in the next change.
- A box the map hides for anybody to search is still a CACHE on its caption
  (DUCK HIDE, CACHE: 2 TO FIND in the pictures above). That is the map's own
  thing and not a job.
- A job walked out of the wrong way still says which gates on the result screen.

## How these were made

A test-mode build of each side, served locally, and one headless Chromium at a
time (`tools/playtest/README.md`):

```
node tools/playtest/jobNames.mjs <url> <dir> --raids=4                        # THE CASE
node tools/playtest/jobNames.mjs <url> <dir> --raids=4 --told=stakes          # THREE POSTS
node tools/playtest/jobNames.mjs <url> <dir> --raids=6 --banked=4 --stash=poke-ball:4 --pack=poke-ball:2   # POKé BALL RUN
node tools/playtest/jobNames.mjs <url> <dir> --raids=4 --told=stakes --phone=portrait
node tools/playtest/jobNames.mjs <url> <dir> --raids=4 --phone=landscape
```

The before pictures are the same commands with `--before` against a build of
the commit before this one. Each writes `landing.png`, `place.png`,
`wireless.png` and `said.json`, and on the new build fails an old word anywhere
a job is named.
