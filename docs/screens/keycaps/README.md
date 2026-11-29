# One way of writing "press this key"

This is row 9 of the cynic's menu teardown (28 Nov 2026). A key used to be written four ways:
- boxed, on the controls bar
- in square brackets, on the harbour hint line, the rim, THE MAP and the pack: "[ARROWS] CHOOSE", "[Z] CLOSER", "DROP ONE [X]"
- after a colon, in the minigames and a fight: "SPACE: jump · ESC: stop", "Choose a POKéMON ESC: cancel"
- as a plain word, on every screen's keys line: "ARROWS move · ENTER take or leave"

Now every one is a keycap, ink lettered in white, as the bar draws its keys. On a screen's dark help strip the cap is light, lettered in the strip's ink.
- `src/game/ui/keycaps.ts` reads a line into keys and words.
- The DOM draws it with `keycapMarkup` and `keysLineMarkup`.
- The canvas draws it with `ui/keyedLine.ts`. That covers the harbour's hint line, the minigames' key lines and the result card, and a fight's party prompt.
- The game's words still name keys as they did: `keyHint`'s `[B] PACK`, and a keys line's `ENTER take`.

While the touch pad is in use, a line stays one text, so the pad's own words for its keys ("[PACK]", "OK", "BACK") still reach it.

| | before | after |
|---|---|---|
| YOUR THINGS' keys line | ![](before-your-things-1280x800.png) | ![](after-your-things-1280x800.png) |
| the harbour's hint line | ![](before-phrases-1280x800.png) | ![](after-phrases-1280x800.png) |
| THE MAP's zoom key | ![](before-map-1280x800.png) | ![](after-map-1280x800.png) |

Made with `tools/playtest/menusAudit.mjs <test-mode build url> <out> --window=1280x800 [--port=N]`, which now fails a key written as anything but a keycap. That covers a bracket or colon in a screen's own words, and a keys line that names a key with no cap. On `main` it named four loose keys across the five screens it was asked about. On this change it named none on any of the 23 screens.
