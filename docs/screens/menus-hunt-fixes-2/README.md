# Menus and battles hunt, second round of fixes

What the menus and battles hunt (2 Dec 2026) found that is fixed here, before and after.
`d` is a 1280x800 window; `p` is a 390x844 phone with touch play on.

| Before | After | What changed |
| --- | --- | --- |
| `before-d-title-help.png` | `after-d-title-help.png` | HELP over the title no longer shows CONTINUE, MAKE A MAP and the logo through it: the title hides its face while a screen covers it, and puts it back after. |
| `before-d-title-settings.png` | `after-d-title-settings.png` | The same for SETTINGS, which sat jammed over the logo. |
| `before-d-things-chest.png` | `after-d-things-chest.png` | A chest of two things showed MORE and a scroll bar because seven rows did not fit its pane. It now draws as many whole rows as fit, so a short chest never scrolls. |
| `before-d-ball-row.png` | `after-d-ball-row.png` | In the battle's bag list, the chosen card's gold edge is drawn over the 16px picture, so the ball no longer cuts the frame. |
| `before-d-party-plates.png` | `after-d-party-plates.png` | A sliver of the foe's health box showed under the POKéMON and ITEM party cards. The plates step aside while the party is up and come back when it closes. |
| `before-d-item-heal.png` | `after-d-item-heal.png` | ITEM x3 and HEAL x3 counted the same Potions. HEAL is now just HEAL, greyed out when nobody is hurt or nothing heals. |
| `before-p-team-holding.png` | `after-p-team-holding.png` | The phone TEAM card cut the held item to "Leftove". The name now has its own room and an ellipsis if it is ever too long, and a tight room drops the HOLDING label first. With nobody in the chest there is no FIND field and the keys line does not name FIND. |
| `before-d-dex-page.png` | `after-d-dex-page.png` | The first dex page offered BACK A PAGE, which led nowhere. A page way with no page gets no button. |

The before pictures are the hunt's own (`d02`, `d14`-era title shots, `z-ballrow`, `d61`, `d32`,
`pz-team-holding`, `d18`). The after pictures were taken in the WSL Chromium helper against a
`VITE_EPTW_TEST_MODE=pixels` build of this branch, driven with `tools/playtest/ai-player/act`; the
wild fight was started from the page with `WorldScene.transitionToBattle`, and the ball row is a
3x clip of the battle's bag list. The "Professor Oak's table" line on the dex page was fixed in the
first round (#1151), which this branch did not yet have when the picture was taken.
