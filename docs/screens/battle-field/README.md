# A fight's field: both Pokémon on their own platforms, the panel across the screen

> Since 1 Dec 2026 the player's Pokémon stands with its back picture's cut on the panel's edge and its platform behind it, because stood on the middle of the platform every back picture read as sunk into it: `docs/screens/battle-sprite-placement/`.

The cynic's menu teardown (28 Nov 2026), row 1: in every fight the player's own Pokémon stood on the top of the command panel with no platform under it, so its back picture's straight cut read as a Pokémon cut in half; its HP box sat on the foe's platform; and the panel was a white slab narrower than the screen, with black either side and under it.

Now the single battle's field (`singleBattleBackdrop` in `src/game/scenes/battleBackdrop.ts`) paints out the old platform and ground and stands the foe's platform a little higher and a copy of it under the player. The player's Pokémon stands whole on its platform, its HP box sits between the two platforms, and the panel (`BATTLE_PANEL_FRAME`) spans the screen. (Since 9 Dec 2026 the panel is framed a few pixels in from the screen's edges instead, the field round it: `docs/screens/battle-panel-frame/`.) A flier is lifted only as far as the screen allows, so no foe loses its head off the top.

| window | before | after |
|---|---|---|
| 800x600 | ![](before-800x600.png) | ![](after-800x600.png) |
| 1213x869 | ![](before-1213x869.png) | ![](after-1213x869.png) |
| 1280x800 | ![](before-1280x800.png) | ![](after-1280x800.png) |
| 1920x1080 | ![](before-1920x1080.png) | ![](after-1920x1080.png) |

The tallest back picture against the tallest flier, at 1280x800 (no headroom over the composition there): ![](after-1280x800-gyarados-dragonite.png)

Made with `tools/playtest/battleField.mjs` against test-mode builds of `main` (6b0ae1d4, `--before`) and of this change:

    VITE_EPTW_TEST_MODE=1 npx vite build --outDir <build>
    node tools/playtest/battleField.mjs <build> <out> [--port=<CDP port>]
    node tools/playtest/battleField.mjs <build> <out> --windows=1280x800 --lead=gyarados --foe=dragonite

It fails a back picture that ends within 12 game pixels of the panel and a panel whose paper stops short of the canvas's edges.
