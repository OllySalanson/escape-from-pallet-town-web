# THE BOLTHOLE's one key, drawn once

The usability test of 12 Dec 2026 gave five fresh players the first hour. Jo, Pat
and Nia loved THE BOLTHOLE, walked round it and left. None of them found
decorating, because H was named only on the controls bar beside the game. Nia:
"Nia would walk round her house, admire it, and leave."

Now `[H] DECORATE` is drawn along the foot of the screen through the first visit,
as SPACE is at the starter table and at the rail. It shows the house's one key and
nothing else: the mat's `[DOWN] OUT` stays on the bar. Pressing H, or walking out
of the house, takes it off the screen for good, and the bar still names it.

On a phone nothing changes. The tray's DECORATE key is already lit gold as a key
of the moment, so drawing the line too would only repeat it.

| | Before | After |
| --- | --- | --- |
| Laptop, first visit, on the mat | ![](before-laptop-first-visit.png) | ![](after-laptop-first-visit-on-the-mat.png) |
| Laptop, first visit, off the mat | | ![](after-laptop-first-visit-off-the-mat.png) |
| Laptop, second visit | | ![](after-laptop-second-visit.png) |
| Phone, first visit (no change) | ![](before-phone-first-visit.png) | ![](after-phone-first-visit.png) |

## How these were made

Each picture comes from a `VITE_EPTW_TEST_MODE=pixels` build served by `vite preview`
(built with `--base=/`). The "before" build is `main` at `455d11c00`.

    EXPECT_DRAWN=1 node tools/playtest/houseKeyOnce.mjs http://localhost:<port>/ <out> --window=1280x720
    EXPECT_DRAWN=1 node tools/playtest/houseKeyOnce.mjs http://localhost:<port>/ <out> --phone

The driver starts a new game and walks into the house. It takes a picture on the
mat and one off it, walks out and back in, and takes a third. With `EXPECT_DRAWN=1`
it fails if the line drawn is wrong at any of those steps.
