# A mission that pays money says it with ₽

Two missions pay money: THE BOUTIQUE's PATTERN BOOK (₽1000) and THE GAME CORNER's COIN CASE (₽1500). Their hand-overs said "You received 1000 Pokédollars." Everywhere else the game writes money with the ₽ sign: "You found ₽10!", Bill's prices, the pack's money tag. So the two rewards now say "You received ₽1000." and "You received ₽1500.", and the favours list says "Reward: ₽1000."

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

Both are `07-said-6.png` from `node tools/playtest/oaksTour.mjs <url> <dir> --mission=7`, on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this branch (after).
