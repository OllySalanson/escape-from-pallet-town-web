# A fight's POKéMON is a party screen

The cynic's menu teardown (28 Nov 2026), row 8. A fight's POKéMON list was a bare line of text in the panel, for example "CHARMANDER BRN 7/31 · PIKACHU Lv 12 30/30". It had no icon, so a nicknamed Pokémon gave no hint of its kind, and no HP bar. That is the moment a player needs the most information.

It now opens a party screen, as FireRed's does. Six slots stand two abreast over the dimmed field. Each slot has:
- the Pokémon's party icon
- its name
- its level and HP bar
- its HP numbers
- a status badge in FireRed's colours

The slot under the cursor is gold. The prompt and a refusal stay on the panel's top line.

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/battleLines.mjs <test-mode build url> <out> --party --status=burn [--port=N]` against test-mode builds of `main` and of this change. It now fails unless every Pokémon has a slot of its own.
