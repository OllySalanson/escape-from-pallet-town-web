# A hunter fight reads its repeats once

Rosa, the phone newcomer of the 12 Dec 2026 usability test: "her SHELLDER used
WITHDRAW again and again, I tapped TACKLE about eight times, every turn was three
or four lines including the LEFTOVERS line ... Around 80 seconds of pressing OK
with nothing to decide."

Each of those lines teaches something the first time. Pat said the LEFTOVERS line
was a delight, because it showed what JOY's gift does. So each one is now read
once a fight. After that it plays on the field with nothing to press:

- **a LEFTOVERS heal**: the HP bar rises and the LEFTOVERS picture lifts off the
  plate beside its name;
- **a Pokémon raising its own stat with the same move again** (WITHDRAW): it
  lunges, flashes white, and its stat chime plays.

The fight itself is unchanged: same moves, same rolls, same winner. Making the
foe stop choosing WITHDRAW was tried first and dropped. Repeated WITHDRAW is
part of why the vale's first fights are easy. With it gone, a lone starter's
win rate against the 'netter' team fell from about 0.7 to 0.42, and three of the
newcomer balance tests failed (`districtEncounters`, `firstJobTrainers`,
`hunter`).

| | Before | After |
|---|---|---|
| Six turns of TACKLE against a SHELLDER that only withdraws | 31 lines, 90 presses | 12 lines, 54 presses |

| Laptop 1280x720, third turn | Phone 412x915, third turn |
|---|---|
| ![before, laptop](before-laptop.png) | ![before, phone](before-phone.png) |
| ![after, laptop](after-laptop.png) | ![after, phone](after-phone.png) |

## How they were made

    npm run dev -- --port <free port>
    node tools/playtest/hunterFightDrag.mjs http://localhost:<port>/ <out dir>           # laptop
    node tools/playtest/hunterFightDrag.mjs http://localhost:<port>/ <out dir> --phone   # phone

The driver stages the fight from the game's own modules: a SQUIRTLE holding
LEFTOVERS at half HP, against LORELEI's SHELLDER, which knows only WITHDRAW. It
presses ENTER through six turns and prints the lines and presses that took. The
"before" pictures were taken with `src/game/scenes/BattleScene.ts` from `main`.
`--plain` plays it outside test mode, at the game's own speed.
