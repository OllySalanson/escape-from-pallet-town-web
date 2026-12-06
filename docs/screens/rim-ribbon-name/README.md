# A mission's ribbon on the rim's row keeps its name inside it

Behind the rim's card, the FOR row puts the mission a raid is out for on Oak's
red ribbon. The row is one line, so a name longer than the row's well ran on
past the ribbon's gold trim and under its right tail: JOY'S MEDICINE BAG lost
its G at 800x600 and stopped at "BA" on a 390x844 phone. The ribbon now keeps
its tails and trim whole, and a name too long for it ends in an ellipsis
inside it. The help line under the card says the whole mission whenever FOR is
picked, and at 1366x768 and up the name fits whole as before.

| | |
|---|---|
| `for-row-800x600-before-after.png` | The FOR row at 800x600, before above and after below, at 3x |
| `for-row-390x844-before-after.png` | The same on a 390x844 phone, before above and after below |
| `after-800x600.png` | The whole rim at 800x600, after |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/wallMapShots.mjs <url> <out>
--window=800x600` and `--window=390x844` (`the-rim.png`), with the hint fix
from #1272 so the driver gets as far as the rim.
