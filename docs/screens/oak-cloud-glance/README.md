# Oak's cloud line, shown as it is said

> **Taken out on 15 Dec 2026.** Five more fresh players saw this glide and still read the line as a figure of speech, so the line moved, word for word, to THE RAID ARENA's door after the first raid, where the town's own cloud is all round the player, and the glide went (`docs/screens/raid-guidance/`). This page is the record of what it was.

On a new game, the partner is handed over at THE RAID ARENA's rail and BLUE takes his ball and jumps. Then Oak says his one story line: **"Our town's under cloud. Grab it back!"**

In the usability test of 12 Dec 2026, all five first-hour players stumbled on that line. Pat asked "grab what?", Nia asked "Which town? What cloud? Grab what back from whom?", Jo and Rosa hesitated, and Leo pressed past it without reading it. Every one of them understood it six minutes later, when the cloud rolled off the P.C. The idea worked once it was seen. The line came before the picture.

Now, while Oak's box is up, the view glides from the rail out over the pit and holds on the cloud that lies over the vale. That is the harbour's own cloud, the one the whole game is about. Then it glides back to exactly where it was. That takes two seconds (`base/cloudGlance.ts`: 600 ms out, 800 ms held, 600 ms back). Oak's words are unchanged. A press or tap during those two seconds does nothing, so the line cannot be skipped unread. Once the view is back, one press moves on as before. Players who asked for reduced motion never see the glide.

| | Before | After: over the cloud | After: coming back | After: back at the rail |
|---|---|---|---|---|
| Laptop, 1280x720 | ![](before-laptop.png) | ![](after-laptop-over-the-cloud.png) | ![](after-laptop-coming-back.png) | ![](after-laptop-back.png) |
| Phone, 390x844 | ![](before-phone.png) | ![](after-phone-over-the-cloud.png) | | ![](after-phone-back.png) |

## Why the pit's cloud and not the P.C.

The report suggested gliding the camera up the harbour's carpet to the P.C. under its cloud. But Oak says this line inside the great hall, which is a room with no harbour in it. Going out to the harbour and back means building the harbour scene and then the hall again. `measure.mjs` (here) timed that on a production build. On a phone-speed browser (CPU slowed 4x), the first build of the harbour under its full cloud took 3.4 s and 3.1 s in two runs, and building the hall again took another 0.6 s. That is about four seconds of a frozen screen in the middle of a two-second beat. On a laptop it is about 0.9 s plus 0.3 s. Firstmate's call was the harbour if the wait was not noticeable and the pit's cloud if it was, so the hall's own cloud is what this shows.

## How the pictures were made

`shots.mjs` (here) plays a new game on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after): NEW GAME, up the runner to the middle ball, YES, and on through the hand-over and BLUE until Oak's line is up, with the loop paused and stepped 100 ms a frame. It presses SPACE in the middle of the glide and checks that the box is still up. The log showed the camera at y 706 before the line, 434 over the pit, and 706 again once back, with no jump after it.

    node docs/screens/oak-cloud-glance/shots.mjs <url> <out-prefix> 1280x720
    node docs/screens/oak-cloud-glance/shots.mjs <url> <out-prefix> 390x844 mobile
