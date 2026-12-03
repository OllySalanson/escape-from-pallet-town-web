# Millbrook's fountain pocket

Finding 7 of the non-gamer playtest of 3 Dec 2026: on a new save's first raid,
a player stood on Mill Square's south row just west of the fountain (89,164)
and pushed west at a flower planter, down at the blue house's roof and up at
Ada racing round the fountain, for half a minute of raid clock.

The planter now stands by the produce on the square's east side (101,160), so
the way west along the south row is open to the bench, with lawn north of it.

| | Before | After |
|---|---|---|
| Desktop, 1280x800 | ![](before-desktop.png) | ![](after-desktop.png) |
| Phone, 412x915 upright | ![](before-phone.png) | ![](after-phone.png) |

Each picture is a fresh save's first raid, a `VITE_EPTW_TEST_MODE=pixels`
build served by `vite preview`, driven in the machine's headless Chromium
(`fm-browser.sh`) through `tools/playtest/deploy.mjs`, with the phone emulated
by `tools/playtest/phone.mjs`'s `portrait` device. The driver walked from the
landing (96,161) to 89,164 and then pressed left three times. Before, the
player was still on 89,164; after, on 86,164, beside the bench.
