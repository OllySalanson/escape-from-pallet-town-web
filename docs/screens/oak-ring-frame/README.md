# Oak's ring where no controls bar stands

At 1280x720 and 1366x768 the controls bar has no room and there is no touch pad,
so when Oak rang (the hunters out, the job done, a minute left) nothing lit at all.
His key now joins the frame's FULL SCREEN, SETTINGS and HELP: under HELP in the
margin, or left of SETTINGS where those stand over the game's corner (1024x768).
It is gold, shakes for the second it rings, stays lit until answered, and a click
answers it as O does. It is drawn only while he rings.

- `before-1280x720.png` - the hunters are out and Oak has rung: nothing shows it.
- `after-1280x720.png`, `after-1280x720-corner.png` - the gold key under HELP.
- `after-1024x768.png`, `after-1024x768-corner.png` - left of SETTINGS over the game's corner.

Made with a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`, served by `vite preview`):

    node tools/playtest/oakWireless.mjs <build url> <out> --window=1280x720 --hunter=4
    node tools/playtest/oakWireless.mjs <build url> <out> --window=1024x768 --hunter=4

`t3-ring-lit.png` is the full frame; the corner pictures are its top right, four times up.
