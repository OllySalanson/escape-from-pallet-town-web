# NEXT LV has the chest card's width

THE CHEST's Pokémon card, laid out two figures a row in a tight window, gave
NEXT LV half the card like ATTACK or SPEED. Its figure is a fraction (39/44 at
level 5, 1,234/1,500 later), so on a phone its label broke over two lines:
NEXT above LV. Every newcomer sees it, because the last thing JOY says on
coming home from mission 1 is to give her LEFTOVERS here.

- `before-phone.png` - before this change, iPhone (390x844) touch play: BULBASAUR
  holding the LEFTOVERS, NEXT LV broken over two lines, and HOLDING alone on
  the row below.
- `after-phone.png` - this change, same screen and save: NEXT LV 39/44 on one
  line across the card, HOLDING beside SPEED, so the card is no taller.
- `after-800x600.png` - this change at 800x600, a shallow window where NEXT LV
  was already hidden: HOLDING now sits beside SPEED, one row shorter.

Made with `tools/playtest/ai-player/act` (`EPTW_DEVICE=iphone`, then
`EPTW_WINDOW=800x600`) against `?testmode=pixels` builds without and with the
change, on a new save home from mission 1.
