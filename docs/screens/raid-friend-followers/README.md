# A friend's Pokemon follows them on a raid

The captain, 1 Dec 2026, two players in one raid room: "I can't see the other
players' Pokemon following them around". Each player's own lead walked at their
heel on their own screen, but the room's messages never said who it was, so
on everybody else's screen the friend walked alone.

Two tabs of one browser as two friends, OLLY and AMY, on the local stand-in
(`?harbour=local`), against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels`):
`main` at `20c942f7` with only the stand-in fix this branch also makes (before:
without it the second tab cannot get into the room at all), and this branch
(after). AMY walks a few tiles off, each screen is photographed, then AMY's
whole party faints and OLLY's screen is photographed again:

```bash
node tools/playtest/friendFollowers.mjs <test-mode build url> <dir>
```

On `main` it says, word for word:

```
FAULT OLLY does not see AMY followed by bulbasaur: {"tile":{"x":96,"y":161},"mine":"bulbasaur","friends":[{"name":"AMY","tile":{"x":98,"y":164},"partner":null}]}
```

and on this branch `friendFollowers: every check held`.

| | |
|---|---|
| Before: OLLY sees AMY walking alone | ![](before-olly-sees-amy.png) |
| After: OLLY sees AMY's Bulbasaur one step behind her | ![](after-olly-sees-amy.png) |
| After: AMY sees OLLY's Bulbasaur, on its own tile behind him | ![](after-amy-sees-olly.png) |
| After: AMY's party has fainted, and OLLY sees her walk on alone | ![](after-olly-sees-amy-fainted.png) |

Both tabs share one save, so both leads are the same Bulbasaur; two devices
would each walk their own lead, any of Kanto's 151, shiny in its own colours.
