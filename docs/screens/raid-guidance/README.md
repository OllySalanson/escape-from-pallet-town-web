# Raid guidance: the bike glance, the cloud line, the wireless, the second rail, and Oak walking home

Section 11, items 2, 3, 5 and 10, of the 15 Dec 2026 usability retest (five fresh players). Oak's words are
the same words, word for word; only where and when they are said has moved, and what the camera does while
he says them.

**The feeling.** When Oak says "The bike's coming to WESTWARD ROAD!", the player *sees* it ride in out of the
cloud and feels the way home is real and near, and tells a friend "Oak sends you a bike and you watch it
come". When he says the town is under cloud, the player is standing in it.

Every picture is the real game, a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`) served with
`vite preview`, driven by `tools/playtest/`: before is `main` at a5cbba3b2, after is this branch. Laptop is
1280x720; phone is `--phone=portrait`.

## 1. The bike Oak calls is watched coming

Before, Oak's line went up and the view stayed on the player. The bike had come in off screen, into cloud
that four of five players never looked at, and they walked the wrong way.

![Before: Oak's line, no bike anywhere in view](1-bike-before-laptop.png)

After, the view glides out to WESTWARD ROAD under his line, the bike rides in out of the cloud as the view
gets there, and the view comes back. The box holds until the view is home, the raid clock is not charged for
it, and a player with reduced motion on is not moved.

![After: gliding out over the town](1-bike-after-laptop-1-out.png)
![After: the bike rides in out of the cloud](1-bike-after-laptop-2-there.png)
![After: back with the player](1-bike-after-laptop-3-back.png)

![After, phone: the bike at the cloud's edge](1-bike-after-phone.png)

`node tools/playtest/firstRaid.mjs <url> <dir> --window=1280x720 --seed=7 --catch --home --again --shots
--wireless` (the `the-ride-glance` shots; `--phone=portrait --dpr=1` for the phone).

## 2. "Our town's under cloud. Grab it back!" is said out in it

Before, Oak said it at the rail over the pit's cloud before the first jump, and five of five took it as a
figure of speech.

![Before: the line over the pit, before the first jump](2-cloud-line-before-laptop.png)

After, he says it out at THE RAID ARENA's door after the first raid, the harbour's own cloud round the
avenue, a few steps before it rolls off the P.C.

![After: the line out at the arena door](2-cloud-line-after-laptop.png)
![After, phone](2-cloud-line-after-phone.png)

Same `firstRaid.mjs` runs.

## 3. Oak's wireless names the way the needle points

Before, the set named the straight line to the ride, so at the spot where the walk to WESTWARD ROAD's bike
sets off south it said "south-west" under a needle pointing south. After, it names the needle's way.

![Before: "to the south-west" under a needle pointing south](3-wireless-before-laptop.png)
![After: "to the south", where the needle points](3-wireless-after-laptop.png)

![Before, phone](3-wireless-before-phone.png)
![After, phone](3-wireless-after-phone.png)

`node tools/playtest/oakWireless.mjs <url> <dir> --window=1280x720 --stand=74,141 --ride-called --at=3
--follow=home` (`t3-02-home`; `--phone=portrait` for the phone).

## 4. [SPACE] LOOK DOWN stays through the second jump

Before, the hint went once the key had been pressed once, and the second rail stood bare.

![Before: the second rail, no hint](4-second-rail-before-laptop.png)
![After: the second rail, the hint still there](4-second-rail-after-laptop.png)
![After, phone: [OK] LOOK DOWN](4-second-rail-after-phone.png)

The `again-at-the-rail` shots of the `firstRaid.mjs` runs above.

## 5. The view goes with Oak to his lab's cloud

Before, the view looked along the cloud to his lab while he said he was done, and came back before he set
off, so five players at THE BOLTHOLE did not know where he had gone
([the old look](../captains-homecoming/4-out-of-the-house-after.png)). After, once he has said it, the view
goes with him, his parcel over his head, sees the cloud's edge stir as he gets there, and comes back.

![After: setting off past the fountain](5-with-oak-after-laptop-1.png)
![After: past the P.C.](5-with-oak-after-laptop-2.png)
![After: at his lab's cloud](5-with-oak-after-laptop-3.png)
![After, phone](5-with-oak-after-phone.png)

`node tools/playtest/oaksTour.mjs <url> <dir> --mission=2 --window=1280x720` (`the-view-goes-with-oak`;
`--phone=portrait --dpr=1` for the phone). It checks the view went with him after his line, and every other
tour check, at both sizes.

## Not pictured

The machine was needed for other work, so these runs were not made: the phone before pictures for 1, 2 and
4, and the before tour run for 5 (the older picture linked above stands in for it).
