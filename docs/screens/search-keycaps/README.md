# A search names its keys as keycaps

The search panel of a cache, a beaten trainer's bag or a pile on the ground typed
its keys: `[1] REPEL x2`, `[1-2] TAKE [SPACE] ALL`. Every other keys line in the
game draws each key as a keycap. Each key is now a cap in its row's own ink:
the rare find's blue, a taken row's quiet grey.

| | |
|---|---|
| `pile-before-after.png` | Two Repels and a Potion on one tile, before and after, at 1280x800 |
| `bag-before-after.png` | A beaten trainer's bag with a pair of Lockpicks as its rare find |
| `after.png` | The whole screen, after |
| `phone-unchanged.png` | On a phone, a row and OK are taps, written in brackets as every phone line writes a tap, and that is unchanged |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/stackedFinds.mjs <url> <out>`, and with
`--device=portrait` for the phone.
