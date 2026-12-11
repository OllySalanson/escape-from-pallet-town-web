# Word of the beta reset on the title

A friend who last played before 5 Dec 2026 opened the game and found NEW GAME alone: the one-time reset (`src/game/save/betaReset.ts`) had taken their team, money and missions, and nothing said why (playtest of 10 Dec 2026, fault 1).

Now the reset leaves a note when it takes a game, and while the device has no game again the title sets Oak's one line over NEW GAME. The note is forgotten as soon as there is a game, so it is said on every visit to the title until then, and never after.

- `before.png` - the playtest's picture of the title after the reset.
- `after-1280x720.png` - the same title now, at 1280x720.
- `after-320x240.png` - the smallest window: the line fits.

Made with the dev server on the plain URL (no test mode, which never runs the reset): `localStorage.clear()`, a save written under `escape-from-pallet-town.save.v1` with no reset mark, then a reload.
