# Joy and Bill take a loss in their own way

A mission's thing found and then lost with a raid is grieved over by its keeper at their shore. On 6 Dec six keepers stopped opening "My parcel never made it home?" and "The key never made it home?" and took it each in their own way, but two were missed: Joy and BILL both still asked "You had it, and it never made it back?", a question about something the player knows better than they do. Now:

- Joy: "Oh dear, my poor bag!", then "As long as you're safe. It'll be lying in MILLBROOK again."
- BILL: "Aw, man... lost it out there?", then "There's more amber where that came from. PINE HOLLOW still weeps."

| Before | After |
|---|---|
| ![](before-joy.png) | ![](after-joy.png) |
| ![](before-bill.png) | ![](after-bill.png) |

Taken against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after), by a one-off driver made of `tools/playtest/harbourCloud.mjs`'s stepped helpers: a save whose keeper's bank is next under the cloud, with their thing found once and not at base, walked beside the keeper at their shore over the scene's own collision, and spoken to.
