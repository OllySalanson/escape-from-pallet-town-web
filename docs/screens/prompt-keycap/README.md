# A dialogue box's prompt draws its key as a keycap

A fight's box names the key that reads its line on, `SPACE ▼`, and the
overworld's box says the same once an arrow has been pressed at a finished
line. It was the last place in the game a key was typed out in red letters,
where every keys line draws it as a keycap. The prompt's key is now a cap in
the prompt's own colour, lettered in the box's, beside its arrow
(`DialogBox.setPrompt`). On the touch pad it still says `OK ▼`.

| | |
|---|---|
| `battle-prompt-before-after.png` | The first lesson's prompt at 1366x768, before above and after below, at 3x |
| `after-1366x768.png` | The whole fight, after |
| `phone-after.png` | The same fight on a small phone, after: `OK ▼` as before |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/firstRaid.mjs <url> <out>
--window=1366x768 --catch --home --shots` (`26-lesson.png`) and
`node tools/playtest/phoneTour.mjs <url> <out> --device=small`
(`small-9-battle.png`).
