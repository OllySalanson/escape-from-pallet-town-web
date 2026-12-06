# Pip talks like a kid

Pip, LINNET's little brother on Mill Square, gossips about anybody who has beaten his sister's race. His lines read like a notice:

| Record | Before | After |
|---|---|---|
| Gold | Somebody beat my sister LINNET by miles. Through the WOODS. She has not stopped talking about it. | ... She hasn't stopped talking about it. |
| Perfect | Somebody ran the mere in 0:09.3. LINNET says it cannot be done faster. She has taken up knitting. | ... LINNET says it can't be done faster. She's taken up knitting. |

The Mill Square sign's "She is furious." is left alone: it's a notice, and the deadpan is the joke.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures were taken with a one-off copy of `tools/playtest/race.mjs <url> --pixels --shot=<dir> --record-in=<gold record>`, not committed. It writes a gold record for the mere dash into the save, walks up to Pip and talks to him. The runs used `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
