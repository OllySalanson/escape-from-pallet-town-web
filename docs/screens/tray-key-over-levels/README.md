# A tray key opens its screen from a screen of several levels

On a phone, a key in the touch pad's tray pressed over an open screen sends
BACK, then opens its own screen once the open one has gone. THE BATTLE
ARENA's counter has levels: the cups, then the bouts, then who to bring. One
BACK only took it back a level, so the tray key waited and gave up. Choosing
who to bring (`before-1-choosing.png`), a tap on THINGS took the counter
back to the bouts and opened nothing (`before-2-after-things.png`). Each
further tap took it back one more level.

Now the tray key gives BACK again while the screen is still up but has
changed since the last BACK, up to four times, so the counter is put away
whole and THINGS opens at once (`after.png`). A screen that BACK does not
change, such as a question waiting on an answer, still keeps the key from
arriving, as before (`switchStep` in `src/game/ui/touchPad.ts`).

Made with the AI player on a phone (portrait) on an explorer save. I went
into THE BATTLE ARENA, tapped OK at RECEPTION through CLASS BOUTS to the
first bout's picker, and tapped THINGS. I also checked that DEX, tapped
over YOUR THINGS, still switches in one tap.
