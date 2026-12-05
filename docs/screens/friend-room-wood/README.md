# RAID WITH A FRIEND stands on the wood floor

RAID WITH A FRIEND was the one hub screen left out of the wood floor (`WOOD_FLOOR_VIEWS` in `HubScene`): with no name chosen it was one white plate across the top of a black screen, and with one its maps were a white sheet on black. It now stands on the floor, against the wall of darker boards a screen with no place behind it uses (the swap of a last Pokémon, the stats page).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/menusAudit.mjs --only=friend-room --window=1280x720 --fit --veteran` against `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of the branch, served by `vite preview`.
