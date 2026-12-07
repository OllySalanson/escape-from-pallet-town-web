# The course keeper says the picnic once

The last mission's ask said the picnic in both boxes, and the second one stiffly: "My girl left her SUN HAT at the picnic, before the cloud came." then "She thinks it was at THE LOST PICNIC." Now it says what happened, then where:

- "My girl dropped her SUN HAT running from the cloud."
- "She thinks it's still at THE LOST PICNIC."

| Before | After |
|---|---|
| ![](before-1.png) | ![](after-1.png) |
| ![](before-2.png) | ![](after-2.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=13`, whose last beat walks to the next keeper, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). The ▼ blinks; the after frame caught it off.
