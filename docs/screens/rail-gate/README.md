# THE RAID ARENA's rail has a gate

Olly, 22 Dec 2026: the way over the rail was a stretch of fence like any other, and the runner stopped
dead at it. Now a Poké Ball stands shut in the rail at the head of the red carpet, and it swings open
as you walk up to it.

**It never says "not for you".** The one time it is shut in your face is a new game with nobody chosen
yet: the three balls stand on its sill, it is dim behind them, and it opens on the friend you say YES to.
BLUE goes out through it ahead of you.

| Walking up, before | After |
| --- | --- |
| ![](before-1280x720-walking-up.png) | ![](after-1280x720-walking-up.png) |

| At the rail, before | After: open, and the carpet runs out through it |
| --- | --- |
| ![](before-1280x720-at-the-rail.png) | ![](after-1280x720-at-the-rail.png) |

| Choosing a partner, before | After: shut and dim until YES |
| --- | --- |
| ![](before-1280x720-choosing.png) | ![](after-1280x720-choosing.png) |

| 375x667, before | After | 412x915, before | After |
| --- | --- | --- | --- |
| ![](before-375x667.png) | ![](after-375x667.png) | ![](before-412x915.png) | ![](after-412x915.png) |

## How they were made

A test-mode build of `main` and of this branch (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`),
served with `vite preview`. The choosing pair is `tools/playtest/firstRaid.mjs --window=1280x720 --shots`,
picture 4. The rest is the same save on its third raid, walked up the runner with the arrow keys.

The gate's art is drawn by `scripts/draw-arena-hall.mts` (the posts and the sill) and by
`paintGateLeaves` in `src/game/base/railGate.ts` (the nine steps of the swing).
