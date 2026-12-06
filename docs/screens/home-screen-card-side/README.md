# The iPhone's ADD TO HOME SCREEN card, on its side

On an iPhone's Safari there is no full screen, so the touch pad's FULL SCREEN
button opens a card instead: Share, then Add to Home Screen. On a phone held on
its side the card opens down the right edge, where the trays stand. The pad's
corner comes before the trays in the page, and neither had a z-index, so the
trays were painted over the card: only Share showed, under DEX, MAP and SAY.

`.tp-corner` now has `z-index: 1`. The card reads whole on its side and stays
as it was upright. It covers the keys under it only while it is open, and the
next tap anywhere closes it.

| Before, on its side | After, on its side | After, upright (unchanged) |
| --- | --- | --- |
| ![Before](before-915x360.png) | ![After](after-915x360.png) | ![After, upright](after-375x667.png) |

Made with `tools/playtest/phone.mjs` (`--device=landscape` and
`--device=small`) on a `VITE_EPTW_TEST_MODE=pixels` build (`--base=/`), with
Safari's answers faked before the page loaded (`document.fullscreenEnabled`
false and `navigator.standalone` false, through
`Page.addScriptToEvaluateOnNewDocument`), then a tap on OK into the harbour
and a tap on FULL SCREEN. In the before picture a second OK tap had talked to
the partner, so the keys are dimmed under its line.
