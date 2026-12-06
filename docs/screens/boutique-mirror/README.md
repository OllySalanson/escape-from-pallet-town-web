# THE MIRROR keeps every piece whole in a small window

In THE HARBOUR BOUTIQUE and the wardrobe at home, THE MIRROR lists what the
try-on is made of, a card a piece, over the glass. In a tight window (800x600,
a phone) its column is 88 units wide, and each card was a HEAD, TOP or BOTTOMS
strip over a name of up to two lines, plus the outfit's NONE. Three pieces
were 222 pixels of cards in a mirror 94 to 134 deep at 800x600: BOTTOMS was cut
through, with no MORE strip, and the glass had no height left at all.

In a tight window a card is now its piece's name and nothing else (a new piece
in the gold its strip was), and an empty slot is not listed. On a short screen
(800x600) the row of small figures turning round goes, and the glass takes its
height and shows the try-on there, at the art's own size, standing on the
glass's floor. A phone is deep enough to keep the turning figures.

| | |
|---|---|
| `mirror-800x600-before-after.png` | At 800x600: a hat tried on (before, after), then a whole look (before, after) |
| `trying-on-390x844-after.png` | A whole look tried on, on a 390x844 phone, after |
| `wardrobe-800x600-after.png` | The wardrobe at home at 800x600, after |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/boutique.mjs <url> <out>
--window=800x600` (`01d-cursor-on-buy.png`, `03-trying-on.png`,
`06-wardrobe.png`) and `--window=390x844`; the driver's own check finds no
words cut on any of its screens at 800x600, 390x844 and 1366x768.
