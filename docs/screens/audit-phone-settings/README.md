# menusAudit's SETTINGS on a phone

`menusAudit.mjs --phone=` opened SETTINGS by clicking the touch pad's settings
button. The pad's buttons answer the end of a touch (pointerup), never a
click, so nothing opened, and the audit photographed the harbour as SETTINGS
and reported it fine. A phone tapping the button opens SETTINGS as it should.

The audit now taps the button as a finger does (`touchTap` from `phone.mjs`),
and every way of opening SETTINGS waits for the screen to be up, so a screen
that does not open fails the audit instead of being photographed.

| Before (the harbour, labelled SETTINGS) | After | After, on its side |
| --- | --- | --- |
| ![Before](before-375x667.png) | ![After](after-375x667.png) | ![After, on its side](after-915x360.png) |

Made with `node tools/playtest/menusAudit.mjs <build> <dir> --phone=small
--only=settings` (and `--phone=landscape`, and with no `--phone` at 1280x800)
on a `VITE_EPTW_TEST_MODE=pixels` build (`--base=/`).
