# A refused piece shakes

Carry a piece onto another in the raid pack or THE CHEST and press OK, or turn
one where it has no room, and the game played the denied sound and nothing
else moved. Two lines had been written for it - "Nothing else will fit there -
something is already standing on it." and "No room to turn it there. Pick it
up and move it first." - and `GridArranging` drew the screen again straight
after saying each, which wiped it before it was ever shown. On a phone, often
played with the sound off, a refusal looked like a press that did nothing.

The answer is on the squares, as the red ghost already is: the red ghost (a
put-down) or the piece (a turn) shakes once, two game pixels either way in
whole steps over 160ms, with the denied sound, and the piece stays in hand.
The dead lines are gone, and with them the screens' `say` for the grid.
Reduced motion blinks it twice where it stands instead, so a refusal is never the sound alone.

- `before-refused.png` - main: the MEDICINE BAG carried onto the Potions and
  OK pressed on a 360x740 phone. The ghost is red; nothing moves.
- `after-shake-strip.png` - this change, the same press, the shake sampled at
  0, 40, 70, 100, 130 and 170ms (the animation paused and stepped by its own
  `currentTime`).
- `after-refused-whole-screen.png` - this change, the whole screen once the
  shake is over: no line of words, the bag still in hand.

Made on a `VITE_EPTW_TEST_MODE=pixels` build with `?menumotion` (test mode
plays no menu motion unless asked) and a driver in Chrome's phone emulation
(`tools/playtest/phone.mjs`, `narrow`): the bag put in the pack as a find, a tap
on it, the pad's right arrow, then OK.
