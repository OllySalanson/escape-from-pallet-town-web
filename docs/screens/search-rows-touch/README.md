# A search's rows on a phone

On a phone, each thing in a cache or a pile was drawn in square brackets: `[POTION x2]` at
mission 1's VILLAGE PUMP, and `[LINEN ROLL]` and `[LOCKPICK x2 - RARE FIND]` in a beaten trainer's bag.
On the touch pad, brackets mean a button on the pad's tray (`[PACK]`, `[OK]`). There is no such
button: a finger takes a row by tapping the row itself. The brackets came from the pad's own
wording, which turned the row's number key `[1] POTION x2` into `[POTION x2]`. Now a phone
draws only the thing, and a keyboard still gets the number as a keycap (`searchRowWords` in
`src/game/ui/SearchPanel.ts`).

| | Before | After |
|---|---|---|
| A beaten trainer's bag, 412x915 | ![](before/1-bag-searched.png) | ![](after/1-bag-searched.png) |
| Two Repels and a Potion on one tile | ![](before/3-pile.png) | ![](after/3-pile.png) |

`before/village-pump-iphone.png` is where it was found: mission 1's VILLAGE PUMP on a 390x844
iPhone, from `firstRaid.mjs --phone=iphone --catch` on a new save.

Made with `tools/playtest/stackedFinds.mjs <test-mode build url> <dir> --device=portrait`, against a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change (after), then cropped to the panel.
