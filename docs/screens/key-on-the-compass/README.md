# Mission 2's key on the compass and on Oak's wireless

On a new save's second raid, the compass under the clock pointed the way to THE BOLTHOLE KEY with no picture beside it. Mission 1's MEDICINE BAG had one. Oak's wireless (O) had no key for the key either: the set was WAY HOME, THE GYM and YOU. The key is kept in MEOWTH'S HOARD's search rather than lying on the ground. The set is built from what lies on the ground, so it never saw the key.

| | Before (`main`) | After |
|---|---|---|
| Landed, Oak's word read | ![](before-landed.png) | ![](after-landed.png) |
| Oak's wireless | ![](before-the-wireless.png) | ![](after-the-wireless.png) |

The "before" pictures come from a first-hour playtest of a brand-new save on `main` (1280x800, `VITE_EPTW_TEST_MODE=pixels`, played with `tools/playtest/ai-player/act`). The "after" pictures come from a pixels build of this change. The landing is from `node tools/playtest/keyRaid.mjs <url>?testmode=pixels <out>`, and every one of its checks passed. The wireless is from the same deploy with O pressed and the set stepped to the key. That deploy's seeded save has Joy's errand open too, which is why the MEDICINE BAG key shows beside it.
