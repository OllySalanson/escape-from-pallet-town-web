# A local's "!" gives way to the player

The cynic's menu teardown (28 Nov 2026), row 14. The "!" over a local whose tale is unheard is placed once over their head. A player walking past on the tile above stood under it, and with their partner beside them and their own chevron over them, they were lost.

Now `WorldScene.settleHeadMark` hides a local's "!" while it would overlap the player, every frame, as the player's own chevron already gives way to a face it would cover. It comes back the moment the player steps away.

The partner walking north of the player is already drawn behind them (`partnerFigure.ts`), so it is left as it was.

| before | after |
|---|---|
| ![](before-1213x869.png) | ![](after-1213x869.png) |

Made with `tools/playtest/localMarkClear.mjs <test-mode build dir> <out> [--port=N] [--before]`. It walks onto the tile above each unheard local it can reach on Mill Square, and fails if the "!" still shows there or does not come back once the player walks away. On `main` it reported the fault; on this change it checked two locals and found none.
