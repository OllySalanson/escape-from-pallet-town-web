# The jump's held breath stands inside the portal's hole

Between the press that jumps and the fall, the rail stamps what the jump puts
at stake: **AT RISK** over what the pack holds, **SAFE** over the partner and
the secure slot. It was laid out from the top of the screen, whatever the
portal's size. On a phone the portal's hole is small and low, so the stamp
was crushed onto its top rim: AT RISK and the pack above the ring, **SAFE**
written across it and the partner's icon over the brass. On a desktop the
stamp fitted, but its AT RISK still sat on the ring, every jump.

Now the stamp is laid out in the hole itself (`stampsTopInHole` in
`src/game/base/heldBreath.ts`). Each line stands where the oval is at least as
wide as the line plus a margin, top and bottom of the line both, and the
whole stamp stays in the upper half of the hole, clear of the partner at the
rail. It stays at twice size where that fits, and drops to its own size where
it does not, as on a phone. With a card up, the portal slides to the middle
as the first words land, and the stamp rides with it
(`ArenaPortalView.stillToGo`) rather than standing off its hole until it
settles.

## Pictures

Each pair is before on the left, after on the right.

- `before-after-phone.png` - the first jump, on an iPhone (390x844 at 3x).
- `before-after-desktop.png` - the first jump, at 1280x720.
- `before-after-mission-2.png` - mission 2's jump, with the rim card up, at
  1200x768, once the portal has settled.
- `mission-2-riding-strip.png` - the same jump at 100, 280, 400 and 600ms
  after the press, with the fix: the stamp rides on the portal as it slides
  in.

## How they were made

Against test-mode pixel builds of `main` (f5839ff2b) and of this branch
(`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`, served by
`vite preview`):

- the first jump: `node tools/playtest/firstRaid.mjs <url>?testmode=pixels
  <out> --window=1280x720 --shots` and the same with `--phone=iphone`, frame
  `15-jump-breath.png`;
- mission 2's jump: `deploy()` from `tools/playtest/deploy.mjs` with
  `missions: 1, raids: 1, level: 7, errands: ['bolthole-key'], owned: [16]`
  (as `keyRaid.mjs` seeds it), stepped at 60fps and shot 100 to 1300ms after
  the jump's button was pressed.

The pairs are cropped and joined with `ffmpeg` (`crop`, `hstack`, scaled
nearest-neighbour).
