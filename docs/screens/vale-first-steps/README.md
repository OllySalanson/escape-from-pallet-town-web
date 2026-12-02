# The vale's first steps (2 Dec 2026)

Three things the Greystone Vale screen hunt of 2 Dec 2026 found in the first
seconds of a raid, fixed where they start.

## Stuck behind a Pidgey on Mill Square

| Before | After |
|---|---|
| ![](before-pidgey-in-the-way.png) | ![](after-pidgey-in-the-corner.png) |

Before: four steps right of the landing, hold Down. The market Pidgey's beat was
its own tile and the one above it, and the player was standing on that one, so it
could never move. The hunt held Down against it for nine seconds.

After: the Pidgey pecks in the square's corner by the sacks, on one tile, and
Down walks straight off the square:

![](after-held-down-walks-on.png)

The cause is any figure whose only other beat tile is the one the player stands on.
`tools/mapcraft/checks.ts` now fails a figure like that within `LANDING_FIRST_STEPS`
(eight) steps of any landing. That check found thirteen of them in the vale: the
Pidgey, Old Peg at the stalls, and eleven people and Pokémon by other landings.
There was no nook beside any of them, so each one now stands on its own tile and
turns about, keeping its beat. Out in a field, walking round a figure is fine, so
the check only asks it of a raid's first steps.

## Oak says the job, in plain words

| Before | After |
|---|---|
| ![](before-first-box.png) | ![](after-first-box.png) |

The first box of a later raid was the job board's own wording: "Dispatch case in
the centre of the map, then out through TAILRACE PATH and nowhere else." Now it
is Oak on the radio, as the first fight is: "OAK: A sealed case is lost in the
centre of the map. Only TAILRACE PATH gets it home!" All four standing jobs
(stakes, case, delivery, sealed cache) say theirs the same way.

## The ghost boat

| Before | After |
|---|---|
| ![](before-ghost-boat.png) | ![](after-boat-at-anchor.png) |

A boat whose way out was still shut was drawn see-through at the jetty's end, and
it read as a glitch. Now it lies whole, out at anchor on the water it will come in
over, riding the swell. When the way opens it sails in from there. How far out it
lies is read off the map: two tiles over open sea, one where a river's far bank is
close, and on a channel with no water past its mooring it is not drawn until it comes.
`exitVehicles.test.ts` checks every boat on every map waits over water, and that
every boat in the vale waits out whole.

## How these were made

`VITE_EPTW_TEST_MODE=pixels npx vite build`, served under the Pages subpath, and
driven in the WSL Chromium with `tools/playtest/deploy.mjs` from a save eight raids
in (`--raids=8 --level=30`), stepped frame by frame. The player is stood four steps
right of the Mill Square landing facing down, and at the Salvage Camp's jetty
before SALVAGE LAUNCH opens. The "before" pictures are the hunt's own, from `main`
at 20c942f7.
