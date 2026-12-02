# The menus and battles hunt, fixed

`before-*` are the hunt's own pictures (2 Dec 2026, `origin/main` at 20c942f7). `after-*` are this branch, a
`VITE_EPTW_TEST_MODE=pixels` build played as a new save with `tools/playtest/ai-player/act` at 1280x800 (`-d-`) and in
the same tab at 390x844 with touch on (`-p-`).

| finding | before | after |
| --- | --- | --- |
| 1. The locker kept the Potions, then a second Pokémon pushed them out | `before-p-bench-offer.png` | `after-d-bench-offer.png`, `after-p-bench-offer.png`, `after-p-things.png` |
| 3. THE MAP was fog and a red dot | `before-d-map.png` | `after-d-map-first.png`, `after-d-map-wayout.png` |
| 4. Three boxes after the catch, clock running | `before-d-caught-lines.png` | `after-d-caught-line.png` |
| 5. Phone YOUR THINGS: LOCKER over the worn pack, chest cut | `before-p-things-top.png` | `after-p-things.png` (fixed on main by #1135) |
| 6. The Holding square went away mid-drag | `before-d-drag-hold.png` | `after-d-drag-hold.png`, `after-d-drag-dropped.png` |
| 8. The same Potions in the pack and the locker | `before-d-things.png` | `after-d-things.png` |
| 10. "waiting at base for your next raid", found in the GARDEN | `before-d-result.png` | `after-d-result.png` |
| 13. A fainted foe's plate stayed | `before-d-faint.png` | `after-d-faint-1.png`, `after-d-faint-3.png` |
| 13. The raid PACK's lower half was dimmed world | `before-d-raid-pack.png` | `after-d-raid-pack.png` |
| The TEAM chip on the rim showed one of the two chosen | - | `after-d-rim.png` |
| 14. Joy asked to heal a fit team before taking her bag back | `before-d-joy.png` | unit test (`centerCounter.test.ts`) |
