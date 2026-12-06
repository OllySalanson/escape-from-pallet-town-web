# The title's keys line draws its keys as keycaps

The line under the title's menu was the one keys line in the game still
spelling its keys out - ARROWS CHOOSE · SPACE SELECT, ESC KEEPS IT, ESC GOES
BACK - while every other screen draws a key as a keycap
(`docs/agents/ui-and-screens.md`, "A key is a keycap, everywhere"). It is now
drawn by `ui/keyedLine.ts`: pale caps lettered in the band's own dusk, on the
same dark band. On a phone it still says D-PAD CHOOSES · OK SELECTS.

| | |
|---|---|
| `keys-line-before-after.png` | The keys line at 1366x768, before above and after below, at 2x |
| `erase-before-after.png` | ERASE YOUR SAVED GAME? at 1366x768, before and after |
| `phone-before-after.png` | The title on a small phone (375x667), before and after: unchanged |
| `after-1920x1080.png` | The whole title at 1920x1080, after |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/titleShots.mjs <url> <out>
--windows=1920x1080,1366x768,390x844 --frames=1` and
`node tools/playtest/phoneTour.mjs <url> <out> --device=small`
(`small-1-title.png`). The pulse of the line is caught wherever a frame falls,
so its brightness differs between pictures.
