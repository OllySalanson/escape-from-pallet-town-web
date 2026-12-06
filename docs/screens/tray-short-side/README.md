# The tray's keys on a short phone on its side

A 360x740 Android held on its side is 740 wide and about 304 to 330 tall once
the browser's bar is taken off. The pad shrank only for width, so there it
stood at full size and left each tray 66 pixels (at 330). With THE CHEST open,
its five keys of its own all went over the right thumb beside DEX, MAP and
SAY: eight keys in four rows about 10 pixels tall, slivers no word fitted. At
915x360 the same keys were 18 pixels.

Now, on its side:

- The pad shrinks for height as well as width, down to its existing floor
  (`MIN_PAD_SCALE`, 0.75), so each tray holds two rows of keys as big as the
  pad (`touchLayout.ts`, `landscape`).
- A screen's own keys go over the right thumb only as far as the rows both
  trays need, and the first of them over the left (`shareKeys`), after the
  standing keys, so they still read in order across the screen: OUT and LOCK,
  then < TAB, TAB > and POKéMON. A single added key, such as the raid pack's
  DROP, still goes right.

Measured key heights with THE CHEST open: 740x330 went from about 10 to 25
pixels, 915x360 from 18 to 28, and 740x304 is 22. The harbour's own keys are
41, 46 and 36 pixels tall there. No word overflows its key.

| Before, 740x330 | After, 740x330 |
| --- | --- |
| ![Before](before-chest-740x330.png) | ![After](after-chest-740x330.png) |

| After, 740x304 | After, the harbour at 740x304 | After, 915x360 |
| --- | --- | --- |
| ![740x304](after-chest-740x304.png) | ![Harbour](after-harbour-740x304.png) | ![915x360](after-chest-915x360.png) |

Made on a `VITE_EPTW_TEST_MODE=pixels` build (`--base=/`) with
`tools/playtest/phone.mjs`, given 740x330 and 740x304 devices (a
deviceScaleFactor of 3, touch), opening THE CHEST with
`openThings(undefined, true)`. The before picture is
`menusAudit.mjs --phone=` at 740x330 with `--veteran`, so its save differs.
