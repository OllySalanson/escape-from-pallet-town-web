# FEEDBACK has one name, and SETTINGS no longer repeats HELP

The cynic's row 19.

- **One name.** The FEEDBACK tab opened a panel called CALL OAK'S LAB, and SETTINGS called the
  same thing TELL THE LAB WHAT HAPPENED. All three say FEEDBACK now
  (`feedbackWords.ts`'s `PANEL_TITLE` is the tab's word). So do HELP's
  line for F and the README's keys table.
- **EVERY KEY · SHOW is gone from SETTINGS**: it was the HELP button, which
  stands beside SETTINGS on the bar.
- **Every row has a keys column**, blank where it has no key, so the names stand
  in one line. A row without a key had started about 50px left of one with a key.
  FULL SCREEN shows ALT ENTER, which it answers to.
- The message box is gold because it has the cursor. A focused field is gold
  everywhere, YOUR NAME?'s line included, so it is left as it is.

| | Before | After |
| --- | --- | --- |
| SETTINGS | ![](settings-before.png) | ![](settings-after.png) |
| FEEDBACK | ![](feedback-before.png) | ![](feedback-after.png) |

SETTINGS at 800x600: ![](settings-after-800x600.png)

The befores are the cynic's own shots. The afters were made with
`node tools/playtest/menusAudit.mjs <test-mode build> <out> --window=<size> --only=settings,feedback`.
That audit now fails SETTINGS on two counts: names that do not start at one line
(RAGGED), and an EVERY KEY row (REPEAT). Both fail on the old build.
