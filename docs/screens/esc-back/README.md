# A keys line says ESC back, and the teach panel's fits

The keys lines speak one set of words, and BACK is `ESC back`, "never where
back goes" (`docs/agents/ui-and-screens.md`, "Every screen keeps one keys
line that never goes"). Four still said where: PARTY's two (`ESC back to the
raid`), TEACH A MOVE's in the pack (`ESC back to the pack`) and the console's
naming line (`ESC back to the games`). TEACH A MOVE's was also too long for a
raid's side panel and ended `[ESC] …`, its BACK word cut off; its OK word is now
`ENTER choose`, as a panel's is, in the pack and in YOUR THINGS alike.

| | |
|---|---|
| `teach-1920x1080-before-after.png` | TEACH A MOVE's keys line at 1920x1080, before above and after below |
| `party-1920x1080-before-after.png` | PARTY's keys line at 1920x1080, before above and after below |
| `teach-1280x800-after.png` | TEACH A MOVE's keys line at 1280x800, after |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/sidePanels.mjs <url> <out>
--window=1920x1080` and at its default 1280x800 (`4-teach-*.png`,
`7-party-*.png`).
