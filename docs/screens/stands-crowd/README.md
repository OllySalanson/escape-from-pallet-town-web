# The stands' little crowd does what the cry is

Once a raid is on air, the stands' cries come over the radio as a chip in the
top left: a little crowd and a word for two seconds. The crowd was three blocks
of hair, skin and shirt, five pixels wide. They stood the same way for every
cry, and the loud cries only bobbed them. Next to the hand-drawn world they read
as placeholder art, and on a phone, where the chip goes see-through over a
figure behind it, they faded with the paper and could not be made out at all.

Now they are three people, each with a mop of hair (dark, fair or auburn), two
eyes and a mouth:

- **. . .** (the hush): mouths shut, still.
- **Ooooooh!**: mouths open.
- **GASP!**: mouths open, and they jump a pixel in turn, as before.
- **ROOOAAAR!**: arms thrown up, as the Arena's own crowd does on a cheer
  (`base/arenaStands.ts`, `ARMS_UP`), and they jump.

Over a figure the chip's paper still fades, so what stands behind it reads.
The crowd now stays solid, as the word does and as the compass's needle does:
it is what the chip says.

![Each cry, close: before on the left, after on the right](before-after-close.png)

![1280x720, ROOOAAAR!: before, after](before-after-1280x720.png)

![Phone, ROOOAAAR! with a figure behind the chip: before, the crowd faded into the grass; after, solid](before-after-phone.png)

## What changed

- `src/game/ui/RaidHud.ts`: `CROWD_POSES`, one seven-by-seven picture a cry,
  drawn a pixel at a time in the three shirts and three hair colours. The crowd
  is drawn solid over a figure; the chip's paper still fades.
- `RaidHud.test.ts`: arms up on a roar and not on an ooh, every mouth open on
  an ooh and a gasp and shut in a hush, and the crowd solid over a figure. The
  stand-in text now reports whether it is visible, which the HUD asks before it
  draws a chip's picture, so the crowd and a find's icon are drawn in the tests
  as they are in the game.

## How it was made

`?testmode=pixels` builds: before is `main` at 19d5c4499 (the crowd is
unchanged on `main` since), after is this branch. A copy of
`tools/playtest/firstRaid.mjs --shots` on a cleared save, at
`--window=1280x720` and `--phone=iphone`, that once the raid is the player's
puts it on air and has the stands cry each cry in turn (`WorldScene.standsCry`),
half a second apart, with a picture of each.
