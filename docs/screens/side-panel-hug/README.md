# A short side panel is as tall as what it holds

This is row 16 of the cynic's menu teardown (28 Nov 2026). FAVOURS, THE BATTLE ARENA's counter and KNOCK each stood a few lines at the top of a full-height column, with dimmed world between them and the help strip at its foot. Now those three panels (`is-hugging`) are as tall as their title, body and help. The game shows undimmed below them, and a panel never grows taller than the window: past it, the body scrolls.

The help strip also keeps three clear pixels over its keys line, so a two-line hint no longer runs straight into the keys. The strip is as tall as it was.

| | before | after |
|---|---|---|
| FAVOURS, 1280x800 | ![](before-favours-1280x800.png) | ![](after-favours-1280x800.png) |
| BATTLE ARENA counter, 1280x800 | ![](before-counter-1280x800.png) | ![](after-counter-1280x800.png) |

`tools/playtest/menusAudit.mjs` now fails a side panel with more than 40 game pixels of empty column between its content and its help. On `main` it reports 100 (FAVOURS) and 161 (the counter); on this change, none.
