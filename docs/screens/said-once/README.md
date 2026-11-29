# Each fact said once on a screen

The cynic's row 17: the same words twice, or three times, on one screen. The
help line under a screen should add something the screen does not already
say.

- **THE TRADER**: "He has no trade for a SQUIRTLE." was in the HE SAYS card
  and again on the help line. A refused tile's help line now says nothing.
- **THE TRADER and the DAY-CARE**: "2 POKÉMON AT BASE" in the title and "2 AT
  BASE" on the list. The title's count is gone; the list's stays, since it
  also says how many are out on a raid.
- **THE WALL MAP**: "3 BOSSES TO BEAT" in the title and "3 bosses still to
  beat" on the one map's card. With one map and no boss beaten the title says
  nothing. Once a boss is beaten it still says "N of M bosses beaten".
- **YOUR NAME?** (and a Pokémon's nickname screen): "UP TO 10 LETTERS" on the
  heading, "0 of 10 letters" under the line, and "up to 10" on the help line.
  The count under the line is the one left. The nickname screen's help also
  repeated its bar's "Left blank, it goes by ...", and now says "Type a
  nickname.".
- **THE POKÉDEX**: a tile's help line ended "ENTER opens its page." over a
  keys line that says what ENTER does. It is the number, name and types only.
- **FAVOURS**: a row's help line was the row's own line a third time, under
  the pane that says the whole of it. It says nothing.

The result screen's BANKED three times is row 20.

| | Before | After |
| --- | --- | --- |
| THE TRADER | ![](trader-before.png) | ![](trader-after.png) |
| YOUR NAME? | ![](your-name-before.png) | ![](your-name-after.png) |

After only: ![THE WALL MAP](wall-map-after.png) ![FAVOURS](favours-after.png) ![THE POKÉDEX](pokedex-after.png)

The befores are the cynic's own shots (`eptw-ui-cynic/shots/`). The afters
were made against a test-mode build at 1280x800 with `menusAudit.mjs --only=...`
and `names.mjs` (which now attaches to a browser with `--port`, and fails when
YOUR NAME? names its limit more than once).
