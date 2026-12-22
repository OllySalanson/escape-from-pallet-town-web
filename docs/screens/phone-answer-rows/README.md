# A question's answers are a fingertip tall on a phone

FireRed's YES/NO window puts its answers 16 game pixels apart. On a 360x740 phone
a game pixel is a CSS pixel, so the rows were 16 pixels tall and touching. A tap
answers at once, so a finger a few pixels off its aim answered the other way. A
tap at the centre of the answer window landed on the line between the rows. Some
answers spend something: Joy's YES takes a minute off the next raid, a trainer's
challenge starts a fight, and Bill's machine spends a good.

While the pad is up, each answer's row is now 24 game pixels tall
(`TOUCH_ANSWER_ROW` in `ui/ChoicePrompt.ts`). The box, its frame, its words and
its cursor stay FireRed's. A keyboard and a mouse still get FireRed's 16.

- `before-after-360x740.png`: Oak's *"Shall I take a look at it?"* upright, `main` on
  the left and this branch on the right.
- `after-740x308.png`: the same question on the smallest phone held sideways.

On this branch, a tap 8 pixels above the middle of NOT NOW answered NOT NOW: Oak
went straight on to the mission reminder.

## How they were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served by
`vite preview`, in Playwright's Chromium as `tools/playtest/phone.mjs`'s `narrow`
and `narrow-landscape` devices (pixel ratio 3, touch on). Every press was a CDP
touch: CONTINUE, the pad walking into OAK'S LAB and up to Oak, then OK until he
asks. The save was the one a phone run banked after mission 4. The before is
`main` at 096b0edbe. The upright shots are cut at half size, the sideways one at
half size round the game.
