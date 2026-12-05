# THE CHEST's Pokémon tab says ESC back

Every keys line ends `ESC back`, never `ESC close` (`docs/agents/ui-and-screens.md`, the navigation audit's rule 9). THE CHEST's Pokémon tab came a day after that rule and ended its line `ESC close`. It now ends `ESC back`. ESC does what it did.

- `before-1280x720.png`: `main` at `0aeda023f`.
- `after-1280x720.png`: this branch.

Both are from `node tools/playtest/menusAudit.mjs "http://localhost:<port>/" <out> --window=1280x720 --only=chest-pokemon`, against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`). The keys line is the bottom line of the screen.
