# A raid the clock ran out on says so once

The full report of a raid lost to the clock opened with the headline "THE CLOCK
RAN OUT WITH YOU STILL INSIDE." and then a summary that began "Time ran out.",
the same news twice in a row. The summary is only ever shown under that
headline (`ExtractionScene`), so a timer loss now goes straight to what waits,
what was lost and what came home. A raid lost in a fight keeps "The raid ended
where you fell.", which says something the headline "You went down." does not.

- `before.png`: mission 5, carrying NED's TACKLE BOX when the clock ran out.
- `after.png`: the same save's next raid run out the same way (a different
  pack, so a different list of what was lost: the opening is the change).

![Before](before.png)
![After](after.png)

Made against a test-mode build at `?testmode=pixels`, 1200x768, with the raid
ended by `WorldScene.resolveExpiredRun()` from a scratch copy of `raid.mjs` -
the clock's own ending, without waiting five minutes for it.
