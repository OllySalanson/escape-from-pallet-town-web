# A keyed line when touch play starts under it

A line naming its keys over a harbour game, such as POKéMON JUMP's
`[SPACE] jump · [ESC] stop`, is drawn with keycaps for a keyboard and as one
text in touch play (`ui/keyedLine.ts`). It was drawn only once. Opened with
keys and then touched, the pad's words were written into caps sized for the
keys' words. OK sat in a cap sized for SPACE, and BACK ran out of a cap sized
for ESC and into "stop". The phrase list's `[T] CLOSE` and a minigame card's
`[TAB] who plays` were drawn the same way.

Now a keyed line is drawn again whenever touch play starts or stops, until it
is destroyed.

| Before: opened with keys, then touched | After: opened with keys | After: then touched |
| --- | --- | --- |
| ![Before](before-915x360.png) | ![After, keys](after-keys-915x360.png) | ![After, touched](after-touched-915x360.png) |

Made with `tools/playtest/phone.mjs <build> <dir> --device=landscape --save=<a
saved game> --steps=steps.json` on a `VITE_EPTW_TEST_MODE=pixels` build
(`--base=/`). The steps press a key, open POKéMON JUMP, take a picture, tap the
screen and take another. The before picture is from
`menusAudit.mjs --phone=landscape`, which opens each screen and then touches.
A phone that is touched before the game opens drew the line right already.
