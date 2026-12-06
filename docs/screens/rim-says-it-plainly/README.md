# THE RIM's details say it in sentences

Pointing at a tile on THE RIM's details puts the whole sentence it stands for on the help line. Two of those sentences read like form fields:

| Tile | Before | After |
|---|---|---|
| A WIPE TAKES | At risk: the Raid Pack, Potion ×9, Poké Ball ×4, Antidote ×1, Super Potion ×1. Safe: Bulbasaur (your partner), Abra. | A wipe takes your Raid Pack, 9 Potions, 4 Poké Balls, an Antidote and a Super Potion, but never Bulbasaur (your partner) or Abra. |
| TEAM | Team: Bulbasaur Lv 5 and Abra Lv 16 come. ... Safe: Bulbasaur (your partner), Abra. | Bulbasaur Lv 5 and Abra Lv 16 come. ... A wipe can't touch Bulbasaur (your partner) or Abra. |
| A Pokémon not in the locker | A wipe: Charmander: lost for good. | Charmander would be gone for good. |
| Nothing kept | Safe: nothing: a wipe costs everything you take. | Nothing you take is safe from a wipe. |
| Everything in the locker | At risk: nothing: all of it is in the locker. | Nothing you carry is at risk: it's all in the locker. |
| Nobody picked | Team: nobody yet. | Nobody's coming yet. |
| A hurt team | ... Hurt: Charmander is at 1/22 ... | ... Charmander is at 1/22 ... |

Things are counted the way the raid report counts them (`describeGroup`): "a Potion", "9 Potions", never "Potion ×9".

| | Before | After |
|---|---|---|
| A WIPE TAKES | ![](risk-before.png) | ![](risk-after.png) |
| TEAM | ![](team-before.png) | ![](team-after.png) |

The pictures come from a one-off copy of `tools/playtest/menuShots.mjs`, not committed. After its `rim` picture, it opens DETAILS and moves the pointer onto each tile (CDP `Input.dispatchMouseEvent`). It ran on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
