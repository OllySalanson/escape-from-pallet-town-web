# A row taller than its pane keeps its top whole

A pane scrolls the cursor's row out from under the MORE strip at its foot.
A row taller than the room between the pane's top and the strip was scrolled
until its foot was clear, which put its top under the pane's heading: at
1920x1080 TEACH A MOVE's first card, CHARMANDER · CAN LEARN, had its name cut
in half. The scroll now stops where the row's top meets the pane's edge, so a
tall row stands with its top whole and its foot under the strip that says
there is more (`scrollClearOfStripBy` in `ui/MenuOverlay.ts`).

| | |
|---|---|
| `teach-1920x1080-before-after.png` | WHO LEARNS AERIAL ACE? at 1920x1080, before left and after right |
| `after-1920x1080.png` | The whole raid screen with TEACH A MOVE open, after |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/sidePanels.mjs <url> <out>
--window=1920x1080` (`4-teach-1920x1080.png`). The same run at the default
1280x800 is unchanged.
