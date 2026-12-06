# The prompt under a line, when the screen is touched

The game is played by touch once a finger touches the screen, and by keys again once a key is
pressed (`input/touchPlay.ts`), so a tablet with its keyboard docked, or a phone a key was pressed
on, switches back and forth. Under a line put up while keys were in use, the prompt names SPACE in
a red cap. When the screen was touched, the pad's wording rewrote the cap's letters to OK, but the
cap kept SPACE's width: a red bar twice as wide as its word, under that line and on until the next
one. A line put up by keys whose prompt was the bare arrow also stayed the bare arrow after a touch,
where touch play says "OK ▼". The same red bar showed in fights, where a fight's box always names its
key. Now the dialogue box says its prompt again whenever touch play starts or stops
(`DialogBox.sayPromptAgain`, on `onTouchPlayChange`).

| | Before | After |
|---|---|---|
| A line, played by keys | ![](before/1-by-keys.png) | ![](after/1-by-keys.png) |
| The screen touched | ![](before/2-touched.png) | ![](after/2-touched.png) |
| A key pressed again | ![](before/3-keys-again.png) | ![](after/3-keys-again.png) |

Made with `tools/playtest/promptCapTouch.mjs <test-mode build url> <dir> --device=iphone` against a
`VITE_EPTW_TEST_MODE=pixels` build without this change (before) and with it (after), each picture
the dialogue box cut from a 390x844 iPhone's screen. Before, the driver fails both checks made after
the touch; after, it passes all three. First seen playing `firstRaid.mjs --phone` on all three phone
shapes, in the world's box and in a fight's.
