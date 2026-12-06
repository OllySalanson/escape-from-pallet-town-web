# SETTINGS' names stand by the cursor on a phone

SETTINGS gives every row a keys column as wide as ALT ENTER, so that the names stand in one line whether or not a row has a key. On the touch pad those keys are put away (`menuWords.ts`, KEYCAPS). The column was not: every name stood in the middle of its row, past fifty pixels of nothing.

The column now goes with its keys, so the names stand by the cursor, still in one line. With a keyboard, including a key pressed on a phone, the keys come back and the column with them.

| | |
|-|-|
| `before-and-after-360x740.png` | main left, this change right |
| `after-844x390.png` | this change, on a phone on its side |
| `desktop-unchanged-1280x800.png` | 1280x800, main above and this change below: the same |

All were made with `tools/playtest/menusAudit.mjs --veteran --fit --only=settings` against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`), at `--phone=narrow`, `--phone=iphone-landscape` and `--window=1280x800`.
