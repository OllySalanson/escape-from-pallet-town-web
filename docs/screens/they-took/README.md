# They took it, for good

Lose to a trainer (BLUE, the first hunter, the first time) and the line-up's second beat said **Pidgey, 2 Potions, 2 Poké Balls and your Raid Pack lifted off you and gone for good.** That sentence has no verb. It now says **They took Pidgey, 2 Potions, 2 Poké Balls and your Raid Pack for good.**

The new line's balanced wrap first broke it as "2 Poké / Balls", which reads as a Poké and some Balls. The caption now joins the words of a capitalised name with no-break spaces (`keepNamesWhole` in `run/defeatSequence.ts`), so a line breaks between things and never inside one. THE LOCKER on the next beat is kept whole the same way. Only what is drawn changes. The report's words and every test that pins them stay plain.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The next beat, with THE LOCKER on one line:

![](after-held.png)

The pictures were taken with `node tools/playtest/clockLossShots.mjs <url> <report.json> <dir>`. The report was the game's own (`buildExtractionReport`) for a first raid lost to BLUE: a level 6 Charmander as the partner, a Pidgey, 2 Potions, 2 Poké Balls and the Raid Pack. It was made the way `clockLossReport.ts` makes its own, with `cause: 'defeated'` and no `lostTo`, which is a trainer. Both builds were `VITE_EPTW_TEST_MODE=pixels`, of `main` (before) and of this change (after).
