# What is drawn over what, and what is cut off, on a phone

From the fresh-phone hunt (2 Dec 2026). The `before-` pictures are the hunt's.
The `after-` pictures were taken in the machine's headless Chromium
(`fm-browser.sh`), emulating a 390x844 phone at device pixel ratio 3 with real
touch events, against a `?testmode=pixels` build.

| Finding | Before | After |
| --- | --- | --- |
| 9. The teal mark over the player stood on SAY's words | `before-say.png` | `after-say.png`: the list is drawn over every marker (`PHRASE_PICKER_DEPTH`) |
| 10. A regular walked behind a fire bowl, its flame over their face | `before-regular-in-fire-bowl.png` | Regulars never walk the tile behind a bowl (`harbourBots.ts`). Pinned by `harbourBots.test.ts`, which fails without the fix |
| 11. The worn pack's card was cut to "WO" | `before-worn-clipped.png` | `after-worn.png` |
| 12. The rim's hunter line lost its last letter, and A WIPE TAKES listed the locker's Potions | `before-rim-tiles.png` | `after-rim-tiles.png`: the lead breaks between its halves, and what the locker keeps stands apart under SAFE |
| 13. The rim's rows were 16 to 18 pixels tall | `before-rim-buttons.png` | `after-rim-details.png`: a thumb tall. And DETAILS opens on one tap. Before, its press drew the shorter help line, the card dropped 24 pixels, and the release landed on the clock (`holdRimFoot`) |
| 7. The defeat line-up drew three cards in one place | `before-defeat.png` | `after-defeat.png`: two rows, a size down, with no scroll bar |
| 17. A tap on a pack item used it at once, and the help line said its description again | `before-pack-tap.png` | `after-pack-tap-once.png`: the first tap looks. `after-pack-tap-twice.png`: the second uses it |
| 18. The clock chip peeked out past the MAP's close box | `before-map-chip.png` | `after-map.png` |
