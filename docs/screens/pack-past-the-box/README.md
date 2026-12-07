# PACK opens past a line that names it

After the first catch, Oak says "CHARMANDER's hurt! PACK has a POTION." On a
phone, the pad's PACK went grey under that very box, so a first tap on the key
he named did nothing until OK had closed the box. On a keyboard, B did nothing
there either.

A raid's PACK, TEAM and MAP were dead under every dialogue box, because
`updateRaid` hands a box the frame before it reads them. Now a box that is only
words (`WorldScene.boxIsOnlyWords`) leaves them live, and pressing one takes the
box down, as BACK does, and opens what it names (`openPastTheBox`). A box that
something waits on keeps them dead: a fight behind the last line, the result,
the walk home, a nickname or race to ask, an authored beat, a cast or a
question. A press there would start that thing, not open the pack.

| under Oak's line, tapped by a finger (360x740) | before | after |
| --- | --- | --- |
| PACK | grey; box stays, nothing opens | live; box down, the pack opens on the Potion |
| TEAM (under a box of two lines) | grey | live; box down, YOUR TEAM opens |
| MAP (under a one-line box) | grey | live; box down, THE MAP opens |

`pack-360x740.png`, left to right: before, Oak's line with PACK, TEAM and MAP
grey; before, PACK tapped and nothing happened; after, the same line with the
three keys live; after, PACK tapped and the pack open on the Potion.

## How it was made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) served
locally and opened as `narrow` from `tools/playtest/phone.mjs`. A raid was
deployed with a level 12 Charmander and four Potions in the pack (`deploy.mjs`).
Then the partner was put below half HP, B was marked not yet learnt, and the
game's own `sayFieldHealHint()` raised Oak's line. The pad's PACK chip was
found by its words and tapped with `touchTap`. The box and the running scenes
were read 1.5 seconds later, and BACK closed what had opened. TEAM and MAP were
tried the same way under lines raised with the world's own `interrupt`. Before
is main at dd20e3466 with #1639's title change, which does not touch the raid.
