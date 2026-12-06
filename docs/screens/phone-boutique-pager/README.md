# THE HARBOUR BOUTIQUE's shelf pager on a phone

The pager over the Boutique's shelves (and over YOUR WARDROBE's) is a button either side of the shelf's name. Its two buttons were labelled with their keys, **Q** and **E**. On a phone that is a lone Q and E, letters the touch pad has no key for, beside the tray's own `< SHELF` and `SHELF >`.

Now each button holds its letter and an arrow. The letter is one of the keys the pad words away (`KEYCAPS` in `src/game/ui/menuWords.ts`), and while it is gone the arrow stands in its place. So a thumb sees `<` and `>`, and a key pressed shows Q and E again, at the same moment as every other key word on the screen. With the cursor on an arrow, the help line said "Q or Page Up does the same." By touch it now says "[< SHELF] does the same."

| | |
|-|-|
| `before-844x390.png` | main, an iPhone held sideways: Q and E |
| `after-844x390.png` | the same: `<` and `>` |
| `after-360x740.png` | a 360x740 phone held upright |
| `after-wardrobe-844x390.png` | YOUR WARDROBE, the same pager |
| `after-a-key-pressed-360x740.png` | a key pressed on the phone: back to Q and E, with the cursor on Q |

The shots were taken with `node tools/playtest/menusAudit.mjs <url> <out> --phone=<device> --fit --only=boutique-shop,boutique-wardrobe` against a `VITE_EPTW_TEST_MODE=pixels` build, then cropped to the top of the screen. The last one came from a short driver that taps the screen, presses the arrow keys and photographs the result.
