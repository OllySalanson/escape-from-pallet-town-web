# A hunter stands on the field before their Pokemon does

Before, a hunter's fight opened with their Pokemon already standing there and
only a name in the line ("BLUE would like to battle!"), so BLUE and LORELEI had
no picture of their own in a battle. No trainer in the game had one.

Now each of the six hunters stands on the foe's platform in FireRed's own
picture of them while they challenge, at the size a foe's Pokemon is drawn and
with their feet on the same rim. On the next line, FireRed's "BLUE sent out
EEVEE!", the picture slides back off and the Pokemon and its plate are there.

| | Desktop | Phone |
| --- | --- | --- |
| BLUE, before | ![](before-desktop-blue.png) | ![](before-phone-blue.png) |
| BLUE, after: the challenge | ![](after-desktop-blue-challenge.png) | ![](after-phone-blue-challenge.png) |
| BLUE, after: the send-out | ![](after-desktop-blue-sent-out.png) | ![](after-phone-blue-sent-out.png) |
| LORELEI, before | ![](before-desktop-lorelei.png) | ![](before-phone-lorelei.png) |
| LORELEI, after: the challenge | ![](after-desktop-lorelei-challenge.png) | ![](after-phone-lorelei-challenge.png) |
| LORELEI, after: the send-out | ![](after-desktop-lorelei-sent-out.png) | ![](after-phone-lorelei-sent-out.png) |

## How they were made

`tools/playtest/hunterIntroShots.mjs` against the dev server, in one watched
headless Chromium, `--device=desktop` (1280x800) and `--device=portrait`
(412x915 at 2.625x, touch), one rival a run:

    node tools/playtest/hunterIntroShots.mjs http://localhost:<port>/ <dir> --rival=blue --port=<cdp port> --device=portrait

It builds the hunter's fight with `createHunterTrainer` as a raid deals it at
the start, and photographs each opening line once it has typed out. The before
pictures are the same tool against the commit this change was made on
(`68a840d9`). Desktop pictures are cut to the game's 720 rows above its bar,
phone pictures to the battle above the touch pad.
