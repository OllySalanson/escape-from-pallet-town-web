# A full pack never stops the walk

- `before-1280x720.png`, `before-phone.png`: a full pack walks onto a piece of ground loot. The walk stops under an 18-word box that names no key, and it came back word for word (usability test, 12 Dec 2026).
- `after-1280x720.png`, `after-phone.png`: the same moment now. The icon shakes no over the head, the corner says `NO ROOM FOR ANTIDOTE: [B] PACK` (the search panel's own words), and the walk goes on. SPACE on the piece still answers in full.

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and of this change (`npx vite build --base=/`, served by `vite preview`). A small stepped driver deployed with the pack filled with Potions and walked to the nearest ordinary piece. The windows were 1280x720 and a 412x915 phone at device pixel ratio 1. Each raid lays its loot afresh, so the before and after pieces differ.
