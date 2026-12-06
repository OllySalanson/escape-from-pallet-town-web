# SAY's phrase list keeps off the player

T in the harbour opens the quick-phrase list in the top right corner, as
FireRed's start menu stands. At two columns of six it was 120 game pixels
tall, in a game 240 to 256 tall, and its foot stood on the player's head at
every desktop window (1024x768, 1280x720, 1366x768; at 1920x1080 only their
feet showed): the one about to speak was hidden while choosing what to say.

Now the list keeps FireRed's corner, and where six to a column would cover the
player it goes to three columns of four, or four of three (`phraseLayout` in
`src/game/ui/PhrasePicker.ts`). Each column is as wide as its own longest
phrase, which is what lets three fit a 4:3 window's 330 game pixels. A window
too narrow for that keeps six to a column, as a phone held upright does,
where the list is clear of the player anyway. The place's board takes itself
down for the list, as it already does for a talk box.

- `before-1366x768.png`, `after-1366x768.png`
- `before-1024x768.png`, `after-1024x768.png`

Made with `tools/playtest/popupShots.mjs --only=phrases --window=WxH` against
a test-mode build.
