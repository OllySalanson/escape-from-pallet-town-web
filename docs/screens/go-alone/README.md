# GO ALONE, and Oak goes

Later the same night this went: ESC has the two of you run, and he is never sent away (`docs/screens/out-too-soon/`).

**How to use it:** come home from your third mission. Oak meets you at the rail and walks you out. Press ESC, or BACK on a phone, to go by yourself.

| | Before | After |
|---|---|---|
| The key named | ![ESC YOUR OWN WAY](before-hint-1280x720.png) | ![ESC GO ALONE](after-hint-1280x720.png) |
| Once it is pressed | ![Oak still stood against the player](before-pressed-1280x720.png) | ![Oak gone, the way clear](after-pressed-1280x720.png) |
| The key named, on a phone | ![BACK YOUR OWN WAY](before-hint-phone.png) | ![BACK GO ALONE](after-hint-phone.png) |
| Once it is pressed, on a phone | ![Oak still stood against the player](before-pressed-phone.png) | ![Oak gone, the way clear](after-pressed-phone.png) |

## How these were made

`tools/playtest/oaksTour.mjs --mission=3 --own-way` against a test-mode build, once with `--window=1280x720` and once with `--phone=portrait`. The key is pressed part way through a step, and nobody touches a key after it. Before, Oak is still there a minute later. After, he has walked round the player and gone; that picture was taken 15 seconds after he had.
