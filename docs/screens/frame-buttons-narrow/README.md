# FULL SCREEN, SETTINGS and HELP in a narrow window

A browser window narrower than it is tall, used with a mouse rather than a
touch pad (390x844 here), has no controls bar and no margin beside the game, so
the frame had nowhere to put its FULL SCREEN, SETTINGS and HELP buttons, and
no key opens SETTINGS or HELP. The window does have a deep margin over the
game, so the three buttons now stand there in a row, above the ring's top-right
corner, a game pixel clear of it and of the window's edge.

| | |
|---|---|
| `before-390x844.png` | No buttons anywhere |
| `after-390x844.png` | The row over the game's top-right corner |
| `after-390x844-settings.png` | SETTINGS opened from it |
| `after-360x740.png` | The same at the narrowest phone size |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by
`node tools/playtest/menusAudit.mjs <url> <out> --window=390x844 --fit --only=harbour-yard,settings,help`,
and the same at `--window=360x740`.
