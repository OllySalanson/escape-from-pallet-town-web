# The compass follows what you asked Oak about

The captain, 3 Dec 2026, of calling Oak: "a key mechanic of this game is calling
Oak ... Maybe when we call, it should bring up a menu and give us options of
what we can ask him about." Oak's wireless (`../oak-wireless/`) is that set. This
is the second half of the answer he picked on the board (question 2): **the
compass under the clock turns to the thing you asked about, with its picture.**

When you tune the wireless to a thing and put the set away, the little compass
under the clock goes after that thing, and a small plate beside the dial shows
what it is after. Leave the set on YOU and the compass is the raid's own again.

## Before and after

The raid's own errand, with nothing asked for. Before, the dial pointed and
never said at what:

| Before | After |
|---|---|
| ![The clock with a gold compass under it and nothing beside it](before-close.png) | ![The same compass with a small plate on its left showing the job's case](after-own-job-close.png) |
| ![The whole raid screen before](before.png) | ![The whole raid screen after: the job's case beside the dial](after-own-job.png) |

Asked for, and followed:

| The way home | A favour | A hunter not yet met |
|---|---|---|
| ![A green dial with the bicycle beside it](after-way-home-close.png) | ![A gold dial with Oak's parcel beside it](after-favour-close.png) | ![A red dial with a red pin beside it](after-hunter-close.png) |
| ![The raid screen, the compass green to the bicycle](after-way-home.png) | ![The raid screen, the compass after the parcel](after-favour.png) | ![The raid screen, the compass red to the hunter](after-hunter.png) |

A phone, played by touch only:

| Before, upright | After, upright | After, on its side |
|---|---|---|
| ![A phone held upright before: the dial alone](before-phone.png) | ![A phone held upright: Oak's parcel beside the dial](after-phone-portrait.png) | ![A phone on its side: a red pin beside a red dial](after-phone-landscape.png) |

## What it does

- **Only asking sends it.** Tune the set (an arrow, a key or a pin) and put it
  away, and the compass follows the thing it was left on. A set that was opened
  and shut without tuning changes nothing.
- **YOU gives it back.** YOU has nowhere to point at, so leaving the set on YOU
  returns the compass to the raid's own errand.
- **Green is still the way out, and red is new.** Asked for a way home the dial
  is green, as it always is to an exit. Asked for a hunter it is red: that is
  where not to go.
- **A thing that is got or gone is forgotten.** Pick the parcel up, or lose the
  hunter, and the compass is the raid's own again without a word.
- **The clock still wins.** In the last thirty seconds, and once the hunters are
  enraged, the compass goes to the nearest way out whatever was asked. A new
  save's first catch keeps the compass too.
- **The picture is the same one the thing has on the wireless**: its icon,
  somebody's face cut from their figure, or the plain pin for somebody not met.
  It stands on a plate of its own because the first build drew a red bicycle
  straight onto a red roof, and nobody could see it.
- **M still shows the raid map** (the 26 Nov ruling). Nothing here touches it.

## How the pictures were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build`), served locally,
and `tools/playtest/oakWireless.mjs` in the WSL Chromium helper, one browser at
a time:

```
node tools/playtest/oakWireless.mjs <url> out --raids=4 --at=3 --errands=oaks-parcel,brocks-crate --follow=home,favour:oaks-parcel,hard-hunter
node tools/playtest/oakWireless.mjs <url> out --raids=4 --at=5 --errands=oaks-parcel --phone=portrait --follow=home,favour:oaks-parcel
node tools/playtest/oakWireless.mjs <url> out --raids=4 --at=3 --errands=oaks-parcel --phone=landscape --follow=home,hard-hunter
```

`t3-follow-<thing>.png` is each after picture; the before pictures are the same
runs' `t3-away.png` on the build before this change. The close pictures are the
clock's corner (240 by 160 screen pixels from 1000,0) at three times the size.
Each run also fails unless the compass is then after the thing asked for, green
to a way home, with a picture beside the dial, still after it when the set is
looked at again and put away untouched, and back on the raid's own errand once
the set is left on YOU.
