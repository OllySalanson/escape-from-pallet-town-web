# A long press is a press on a phone

On a phone, a long press on most of a menu was left to the browser. For a picture that means the browser's own menu over the game: Download image and Share image on Android, the callout on iOS. Only the touch pad, the grids of squares and a few things you drag cancelled it.

The page now cancels the browser's menu for any long press by a finger or a pen (`withholdBrowserMenu`, `src/game/input/touchPlay.ts`). A mouse keeps its right-click menu, and a text field keeps the long press that pastes into it. iOS sends no event for a long press, so its callout is turned off in the stylesheet: `-webkit-touch-callout: none` on `body.touch-play`, set back to `default` on fields.

`things-360x740.png`: YOUR THINGS on a 360x740 phone. Left is before, right is this change. Each picture a finger can land on is outlined red where the page left a long press to the browser, and green where it cancelled the menu:

- the worn pack in NEXT RAID;
- the padlock in the LOCKER heading (its outline is cut off by the heading);
- the picture of the thing in hand on the card at the foot.

| Where a finger's long press lands | Before | After |
| --- | --- | --- |
| A picture on YOUR THINGS (worn pack, padlock, thing in hand) | left to the browser | cancelled |
| A heading, a tab, CLOSE, the keys line | left to the browser | cancelled |
| YOUR TEAM's partner, a thing in a grid | cancelled | cancelled |
| A mouse's right-click anywhere | left to the browser, unless a screen uses it | the same |

Headless Chrome raises no `contextmenu` for a long press: neither a held `Input.dispatchTouchEvent` nor `Input.synthesizeTapGesture` with a duration. So the driver sends the event Android sends, a `contextmenu` with `pointerType: 'touch'`, at whatever is under the finger, and reads whether the page cancelled it. It ran in Chrome's phone emulation (`tools/playtest/phone.mjs`, `narrow`) against test-mode builds (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`) of main and of this change, on a new game with Charmander, opening each screen from the tray. No real phone was used, so the menus themselves were not seen.
