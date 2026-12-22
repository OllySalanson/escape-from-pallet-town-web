# The FEEDBACK tab reads Feedback

**The ask.** The captain, 10 Dec 2026: "Can we change the feedbackLabel to feedback plz". The tab on the window's edge read FEEDBACK in capitals.

**The change.** The tab's word was already `Feedback` (`FEEDBACK_TAB_LABEL` in `src/game/feedback/feedbackWords.ts`); the capitals came from `text-transform: uppercase` on `.feedback-tab` in `src/style.css`. That is now `none`, so the tab shows its word as it is written, in every window. The panel's title bar and the SETTINGS row keep their own capitals. The tab's size is unchanged: the word is shorter than it was, so it has more room, not less.

## Pictures

Test-mode `pixels` builds of `main` (0f889b986) and of this change, a new game just out in the harbour.

| Window | `main` | This change |
|---|---|---|
| 1280x720 (the tab down the right edge) | ![before, 1280x720](before-1280x720.png) | ![after, 1280x720](after-1280x720.png) |
| 600x800 (along the foot) | ![before, 600x800](before-600x800.png) | ![after, 600x800](after-600x800.png) |
| 480x360 (the small corner tab) | ![before, 480x360](before-480x360.png) | ![after, 480x360](after-480x360.png) |

The word's length along the tab, measured in the page:

| Window | Tab | `main`, FEEDBACK | This change, Feedback |
|---|---|---|---|
| 1280x720 | 112 | 86 | 76 |
| 600x800 | 112 | 86 | 76 |
| 640x480 | 112 | 86 | 76 |
| 480x360 | 50 | 43 | 39 |

## How they were made

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
python3 -m http.server <port> --bind 127.0.0.1 --directory <dir>
node tools/playtest/tabClear.mjs http://127.0.0.1:<port>/escape-from-pallet-town-web/?testmode=pixels <out> --windows=1280x720,600x800,640x480,480x360
```

`tabClear.mjs` now photographs the harbour with the tab (`<window>-harbour.png`) and fails where the word runs past either end of the tab. At 640x480 it names the tab over the game on `main` as here: that window has no room on any edge, and the tab's place there is as it was.
