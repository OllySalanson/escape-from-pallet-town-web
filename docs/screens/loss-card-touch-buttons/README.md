# A result card's buttons are a fingertip tall on a phone

The phones-and-looks hunt (12 Dec 2026, F3) lost a raid on a phone and measured
the card's two buttons. On a 360x740 phone held upright, FULL REPORT was 84x16
CSS pixels and BACK TO THE ARENA 102x16. Sideways they were the same height. The
rim card's rows, SETTINGS and the YES/NO answers already stand a fingertip tall
while the pad is up. The result card's buttons had no such rule.

Now `.moment-buttons .px-button` shares the rim card's touch-play rule in
`style.css`: at least 40 CSS pixels tall, rounded to whole game pixels, with the
words centred. That covers the win card too, which draws the same buttons. A
keyboard and a mouse still get the old size.

- `before-after-360x740.png`: the loss card upright. `main` is on the left
  (84x16 and 102x16), this branch on the right (70x40 and 102x40).
- `before-after-sideways.png`: on top, the hunt's own picture at 740x360
  (`b01-loss-740.png`, BACK TO THE ARENA 102x16). Below, this branch on the
  smallest sideways phone, 740x308, where the card still fits with both buttons
  40 tall.

## How they were made

`tools/playtest/lossCard.mjs --phone=narrow` (and `--phone=narrow-landscape`)
against test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`)
served by `vite preview`: `main` at c835c61ce for the before, this branch for the
after. The driver plays a new save's first raid until it is lost. With
`--phone`, it then touches the headline so the card is played by touch, reads
each button's box and fails if one is under 40 CSS pixels. The pictures are the
driver's `card-by-touch.png`, put side by side at half size.
