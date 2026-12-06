# BROCK'S WORKSHOP's BUILD IT is whole on a 320-wide phone

The phone hunt, 6 Dec 2026. On a 320-wide phone held upright, with every menu given its full
width (#1413), the menus are 254 game pixels high over the pad: about the least room any screen is
laid out in (`MENU_MIN_HEIGHT` is 240). There BROCK'S WORKSHOP's card beside the room stacked its
head, the words "In a raid", the raid picture, BUILDS WITH and its parts, and the OK BUILD IT key
stood nine pixels under the card's foot, cut in half.

Now a screen under 270 high is marked `data-least` (`isLeastRoom` in
`src/game/ui/columnLayout.ts`; 800x600's menus are 290 and stay above it), and there the card
gives up the words over its raid picture, which says "in a raid" by itself. The key that builds is
whole.

| Before (`main` with #1413) | After |
| --- | --- |
| ![](before-320x568.png) | ![](after-320x568.png) |

## How it was made

`tools/playtest/menusAudit.mjs --fit --veteran --only=brocks-workshop` on a
`VITE_EPTW_TEST_MODE=pixels` build that also holds #1413's `touchLayout.ts`, with a scratch copy
of the tool that adds a 320x568 phone (device pixel ratio 2, touch) to `DEVICES`. Before, the
audit said `shop-go out of workshop-info: 9px over`; after, nothing.
