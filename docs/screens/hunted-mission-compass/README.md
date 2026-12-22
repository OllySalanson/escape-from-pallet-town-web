# The compass keeps to a mission's thing nearer than the hunter

*Since 22 Dec 2026 it keeps to the thing however near the hunter is: [compass-keeps-the-thing](../compass-keeps-the-thing/).*

Mission 6, BILL'S OLD AMBER, on a 390x844 phone. A newcomer runs from every wild fight in Tanglewood, and the patch's hunter hears the fights and comes after them. That is the moment in these pictures: the amber is 53 steps north-east, the hunter 74 steps off, and DEER GAP, the nearest way out, the other way.

| | Before (main at 30bb03f27) | After |
|---|---|---|
| The screen | ![before](before-iphone.png) | ![after](after-iphone.png) |
| The compass, three times as large | ![before](before-compass.png) | ![after](after-compass.png) |
| The compass says | the way out: green, the needle south to DEER GAP, the ride on its plate | OLD AMBER: gold, the needle north-east, the amber on its plate |
| Played on to the end | out by DEER GAP without the amber | the amber got, out by FOX RUN |

The two frames are the same game to the pixel everywhere except the compass. Both builds play the same raid, dealt by one seed and stepped frame by frame, so they only part where the compass does.

## How they were made

`rim-save.json` is the save from the phone test, standing at THE RAID ARENA's rim with mission 6 on the card. Against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`, served by `vite preview`):

```
node tools/playtest/huntedMission.mjs http://127.0.0.1:<port>/?testmode=pixels before-iphone.png \
  --save=docs/screens/hunted-mission-compass/rim-save.json --seed=2 --device=iphone --on
```

The driver carries the save on into the raid and follows the compass four steps at a time, running from every wild fight. At the first moment a hunter leads after the player, it prints where everything is and takes the picture. With `--on` it plays the raid to its end and says whether the amber came home. The before picture is the same command on a build of main at the branch's base.

The compass crops are 210x150 at (960,180) of each picture, scaled three times.

Seeds 1 to 8 were tried on main before choosing seed 2:

- At seeds 1, 6, 7 and 8 the nearest way out, FOX RUN, lies the same way as the amber, so main's compass points much the same way. At seed 6 the raid picked the amber up on its way out.
- At seed 3 the amber was already in the pack when the hunter came, and at seed 5 no hunter came.
- Seeds 2 and 4 put the way out, DEER GAP, on the other side.
