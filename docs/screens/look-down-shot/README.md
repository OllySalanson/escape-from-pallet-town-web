# The look-down frame is taken once the portal is open

The first-hour tester read `firstRaid.mjs`'s look-down frame and reported that
the jump mark sits on cloud with no place name, though MILL SQUARE is named
beside it from the hall. In play it is named. The portal opens over 560ms
(`PORTAL_OPEN_MS`) and puts the way in's name over the mark once it has
opened. The driver shot the frame 300ms after the press, mid-way through the
opening, so every look-down it drew showed the mark unnamed.

![The driver's look-down at 1280x720: before, shot mid-opening; after, shot once the portal is open, MILL SQUARE over the mark](before-after-1280x720.png)

![The same on a phone, 390x844](before-after-phone.png)

## What changed

- `tools/playtest/firstRaid.mjs` waits for the portal to finish opening (at
  most two seconds) before it shoots `looking-down`. The game is unchanged.

## How it was made

A `?testmode=pixels` build of `main` at 19d5c4499, a cleared save each time.
The before is the driver as it was. The after is this branch's driver, at
`--window=1280x720` and `--phone=iphone`. A probe stepping the same look-down
on read the portal at 300ms as `opening` with its plate hidden, and from the
next 400ms on as `open` with MILL SQUARE's plate shown, on both sizes.
