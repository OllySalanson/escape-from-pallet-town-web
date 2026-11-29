# Same thing, same spelling

This is row 10 of the cynic's menu teardown (28 Nov 2026).
- **A level** is "Lv 8" everywhere, written once in `src/game/pokemon/levelText.ts`. It was LV8 on YOUR TEAM's card, Lv8 on THE CHEST's tiles, Lv 5 in the dossier and a bare 16 on a box's tile. A capitals heading keeps it as written (`.px-level` and the level classes are never uppercased).
- **A count** is "×6" everywhere, the battle's BALL, ITEM and HEAL included. A multiplier ("NORMAL DAMAGE x1", "SAME-TYPE x1.5") stays an x.
- **POKéMON** with FireRed's small é stays in the battle and the canvas's dialogue only. The phrase list ("CUTE POKÉMON!"), the Battle Arena's POKÉ BALL class, the Pokédex page's category and THE CHEST's "to which POKÉMON?" spell it as every menu does.

| | before | after |
|---|---|---|
| YOUR TEAM, 1280x800 | ![](before-team-1280x800.png) | ![](after-team-1280x800.png) |

THE CHEST's POKéMON tab after: ![](after-chest-1280x800.png)

Made with `tools/playtest/menusAudit.mjs <test-mode build url> <out> --window=1280x800 --only=hall-bench,chest-pokemon`.
