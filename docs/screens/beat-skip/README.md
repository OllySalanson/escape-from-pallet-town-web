# SKIP drawn while the homecoming can be cut short

Two of five fresh players (usability test, 12 Dec 2026) watched the pit's cloud lift and the raid played back with ESC cutting it and nothing on screen ever saying so; one thought the game had frozen. The skip key now stands in the bottom-right corner while a key cuts the beat: `[ESC] SKIP` on a keyboard, `[BACK] SKIP` on the touch pad. It is not drawn over a dialogue box, nor over the first replay a save plays whole, which no key cuts.

| | Laptop 1280x720 | Phone 412x915 |
|---|---|---|
| Before | ![](before-laptop.png) | ![](before-phone.png) |
| After | ![](after-laptop.png) | ![](after-phone.png) |

ESC pressed, the replay ends and the plate goes with it: ![](after-laptop-cut.png)

Made with `tools/playtest/beatSkip.mjs` against test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) of main (`--before`) and of this change, at 1280x720 and with `--phone` (portrait, pixel ratio 2): a first raid a little way out and caught, home with the first replay already talked over, pictured 1.5 s into the walk.
