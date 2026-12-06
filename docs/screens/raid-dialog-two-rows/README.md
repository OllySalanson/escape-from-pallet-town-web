# The raid's dialogue box is two rows, as the harbour's

The raid's box was 80 game pixels tall, three rows of text, while the harbour's
was 56, two rows, at the same width. Walking out of the harbour into a raid, the
same window grew a row taller and covered a row more of the map, and a long line
broke unevenly: the first page of the COBB STEPS line ended at "come out here,"
with its third row empty, and the second page filled all three.

Now the raid's box is 56 too. A long line takes one more press, and `DialogBox`
cuts it where a reader pauses: two even pages of two rows.

- `before-0-0.png`, `before-0-1.png`: the COBB STEPS line in the old box.
- `after-0-0.png`, `after-0-1.png`: the same line in two rows.
- `after-1-0.png`, `after-1-1.png`: the trapdoor cache's line, two pages.

Made at 1280x800 against a test-mode build. A small probe built from
`tools/playtest/dialogWidow.mjs` deploys into the vale, shows each line with
`dialogBox.showMessage` and photographs every page, cropped to the game here.
