# What you walked past, shown as a walk

> **Taken off since (12 Dec 2026).** The captain asked for nothing a raid walked past to be shown at all, so the win card and the full report no longer say it. See `docs/screens/no-left-behind/`.

The captain, 12 Dec 2026, on the win card: "i dont undertsad what this greyed out
bit of poke dollars is about when i leave the raid?" Beside the things that came
home stood a grey box with a ₽ note and ₽60 under it. That was a rare find the
raid had seen and walked out past. Nothing in the picture said so.

**The feeling:** when the card comes up, the player sees their own figure
walking straight past the ₽75 lying in the grass and thinks *it was right
there, and I walked past it*. Next raid they pick it up.

| | before | after |
|---|---|---|
| 1280x720 | ![before](before-1280x720.png) | ![after](after-1280x720.png) |
| phone, 412x915 | ![before](before-phone.png) | ![after](after-phone.png) |

The walk, frame by frame (the slowed clip is `walk-clip.png`):

![walk](walk-frames.png)

## What is on it now

- **The ground it lay on.** It sits on a patch of the vale's own grass, cut from
  `frlg-tiles.png`, at the world's own size (one menu unit to one pixel), so it
  is a little window onto the raid rather than another slot in the chest's tray.
- **The light it was seen by.** Each prize has the raid's gold four-pointed
  gleam over it, pulsing in whole pixels. The numbers are the world's own
  (`PRIZE_GLEAM_*` in `world/twinkle.ts`, now shared by the world and the card).
- **The walk.** The player's figure, with their look and the pack they took,
  walks along the row in front of the prize and off the far side. The walk is
  FireRed's pace (280ms a tile, a whole pixel at a time through a registered
  integer property), and it comes round again every few seconds, so a glance at
  any moment still catches it. With reduced motion the prize lies still under
  its light and nobody walks.
- **How much.** The amount stays on a dark tag in front of it, as the chest's
  counts are.

## Directions weighed

1. **The walk past (taken).** It says *you went by it* and *it is still
   there* with no words, and it is the player's own figure.
2. **A flight that falls short.** The prize flies from the pack toward the
   chest like the haul does and drops to the ground short of it. Rejected: it
   reads as *it would not fit*, which is a different thing and a lie, because
   it was never in the pack.
3. **Take it off the card.** Honest, but it throws away the hook that makes the
   next raid have a destination. The full report still names it.

## How it was made

- Pictures: `node tools/playtest/resultMoment.mjs <test-mode build> <out>
  --window=1280x720` and `--phone=portrait`, on a build with
  `VITE_EPTW_TEST_MODE=pixels` from `main` (before) and from this branch
  (after). The `mission` report is the one that walks past a disc and ₽75.
- Clip: the same with `--clip=mission`, which now records any report by name
  and waits for the walk when something was left behind. The frames were cut to
  the card's row with ffmpeg.
- Real raid: `node tools/playtest/firstRaid.mjs <build url> <out>
  --window=1280x720 --catch --shots` on a new save, which catches the Pidgey,
  fetches Joy's bag and walks out past the raid's ₽75 stake. Its settled card is
  `real-raid-1280x720.png`.
