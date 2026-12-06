# The result stage's band stands clear of the line above it

When a raid gets out, its result stage stands in the place it left, and the row
the team and the haul stand in is a dark band across it. The band reaches ten
units over the row, so a NEW! over a caught Pokémon's head stands on it, but
the row stood only six units under the line above (two on a tight stage). At
1366x768 the band's stepped edge ran through the foot of the `g` in "Nothing
found this time.". The row now stands twelve units under that line, tight or
not, and the band stops two units clear of it.

| | |
|---|---|
| `line-before-after.png` | "Nothing found this time." at 1366x768, before above and after below, at 3x |
| `stage-before-after.png` | The stage at 1366x768, before left and after right |
| `after-1366x768.png` | The whole result, after |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/raid.mjs <url> --pixels --stepped
--window=1366x768 --shot=<out>/end.png`. A first raid with a catch
(`firstRaid.mjs --window=1366x768 --catch --home --shots`) was played on the
same build: the band stands clear of the mission ribbon over it.
