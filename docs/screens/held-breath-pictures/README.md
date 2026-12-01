# The held breath shows what is at stake as pictures

The captain, playing as a new player on 1 Dec 2026, could not read the words
at the rail. The question before the first jump now shows its answer as
pictures (`docs/screens/first-jump-picture/`). But the next second, the held
breath stamped the same things in words: RAID PACK, POKÉ BALL x3, SAFE:
CHARMANDER (YOUR PARTNER), POTION x3.

**The feeling:** on the portal's edge, the hall holds its breath, and the
player sees their pack and its Poké Balls go up under AT RISK, and their
partner and the Potions under SAFE. They are the same pictures the question
just showed, now huge and stamped.

| Before | After |
|---|---|
| ![before](before-1280x800.png) | ![after](after-1280x800.png) |

- There are four lines at most: AT RISK, a row of pictures, SAFE, a row of pictures.
  Each line still lands from twice its size, one at a time.
- Each thing is its own icon (a Pokémon's party icon) drawn at twice its size,
  ringed in the lettering's dark edge and depth, with its count stamped after
  it in the line's lettering: fire for at risk, green for safe.
- A row too wide for the screen leaves off what is least at stake and stamps
  "+N" instead (`fitStakeThings`). The first thing always stays.
- If twice their size would reach down to the player, the pictures are drawn at
  their own size. At 800x600 they still fit at twice ([800x600](after-800x600.png)).
- From a team's fourth raid on it shows only the one thing that would hurt, a
  Pokémon or a better pack, now as its picture.

## How it was made

`tools/playtest/firstRaid.mjs --shots --catch` on a test-mode build
(`?testmode=pixels`, 1280x800), and the rail driver from
`docs/screens/first-jump-picture/` at 800x600, both from a fresh save.
