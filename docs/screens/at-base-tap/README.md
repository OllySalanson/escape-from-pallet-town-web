# +1 AT BASE opens YOUR TEAM

In the 12 Dec 2026 usability run, Rosa played on an upright phone. She tapped "+1 AT BASE" on the TEAM tile of the rim's card, and nothing happened. The only way she found to add PIDGEY was the pad's TEAM button under the game.

Now "+1 AT BASE" stands in a lit window, like the card's LAND, JOB and SKY values. A tap or a click opens YOUR TEAM. Shutting YOUR TEAM brings the card back, showing the team as it now stands, with the cursor where the card starts it.

| | Laptop, 1280x720 | Upright phone, 412x915 |
|---|---|---|
| Before: the card | `before-1280x720-at-base.png` | `before-portrait-at-base.png` |
| Before: just after the tap (nothing happened) | `before-1280x720-after-tap.png` | `before-portrait-after-tap.png` |
| After: the card | `after-1280x720-at-base.png` | `after-portrait-at-base.png` |
| After: the tap opened YOUR TEAM | `after-1280x720-after-tap.png` | `after-portrait-after-tap.png` |
| After: YOUR TEAM shut, the card is back | `after-1280x720-card-again.png` | `after-portrait-card-again.png` |

Before is main at 5d4493d37. After is this change. Both were taken on test-mode builds (`VITE_EPTW_TEST_MODE=pixels`, `vite build --base=/`, served by `vite preview`) with:

    node tools/playtest/rimCard.mjs <url> <out> --window=1280x720 --home=1 --tap-home [--before]
    node tools/playtest/rimCard.mjs <url> <out> --device=portrait --home=1 --tap-home [--before]

`--tap-home` opens DETAILS when the card keeps its tiles behind it. Then it taps "+1 AT BASE": a CDP touch on the phone, a mouse click on the laptop. It fails unless YOUR TEAM opens, and unless ESC then brings the card back.
