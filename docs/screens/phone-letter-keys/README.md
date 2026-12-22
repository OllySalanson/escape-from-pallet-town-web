# A phone is never told a letter key it has none of

The phone hunt of 9 Dec 2026 played the free hour after mission 3 by finger on a
360x740 Android, and two lines still named a keyboard letter to a thumb:

- **YOUR TEAM**, after a tap took PIDGEY from the chest: the status line under the
  screen said *"Pidgey is going. OK leaves it at home, L puts it in front."* The
  help line under it already said `[LEAD]`, the tray's key, and so did the keys
  line - but the status line was worded before the screen rewrote its keys line to
  offer L (it offers LEAD only on a Pokémon that is not the lead), and nothing said
  it again. `ui/menuWords.ts` now names the screen's keys in the status line as it
  does in the help line (`sentenceTrayKeys`), and says both again when a screen
  rewrites its keys line in place.
- **SETTINGS**, on MAP TOOLTIPS: *"Names only while L is held."* (and *"L shows them
  whenever."* when it is on). A phone has no L; its tray's LOOK is what is held. The
  line names LOOK, with the letter in the aside a phone drops: *"Names only while
  LOOK is held."* on a phone, *"Names only while LOOK (L) is held."* on a keyboard.
  `touchWords.test.ts`'s scan of every line now catches "while" and a letter, as it
  did "press" and "hold".

`before-after-lines.png`: the team's status line (top) and the settings help
(bottom), before on the left, after on the right. `before-team-360x740.png` and
`after-team-360x740.png` are the whole team screen.

## How they were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served by
`vite preview`, in Playwright's Chromium as `tools/playtest/phone.mjs`'s `narrow`
device (360x740 at a pixel ratio of 3, touch on), every press a CDP touch: CONTINUE
tapped on the title, TEAM tapped on the tray, PIDGEY tapped out of the team and
tapped back in; then the gear tapped for SETTINGS and the pad's down arrow pressed
onto MAP TOOLTIPS. The save was the one a phone run banked after mission 4. Before
is `main` at 0172636a1, after is this branch; the shots are cut at half size.
