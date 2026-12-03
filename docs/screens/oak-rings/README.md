# Oak rings, and you can ask him about the thing in front of you

The captain, 3 Dec 2026, of calling Oak: "a key mechanic of this game is calling
Oak and I feel like just getting walls of text isn't a good way to achieve that."
Oak's wireless (`../oak-wireless/`) is the set he picked, and the compass that
follows what you asked (`../oak-compass/`) is its second half. These are the two
extras he picked on the board (question 3), both of them.

## Oak rings

When Oak has news, his key beside the game lights gold and rings once. No box
comes up and nothing stops. Press O when you like, and the set opens on what
the news was about.

He rings about three things, each once a raid:

- the hunters have come out (the set opens on the hunter);
- the job is done (the set opens on the way home);
- there is a minute left (the set opens on YOU, which is where the clock is).

Before, with the hunters out, the key said nothing:

| Before | After |
|---|---|
| ![The bar with the OAK key white like the rest](before-key-close.png) | ![The bar with the OAK key lit gold](after-key-close.png) |
| ![The raid screen with the hunters out and the bar as it always is](before-ringing.png) | ![The raid screen with the hunters out: the OAK key is gold, and nothing is over the map](after-ringing.png) |

Answered, the set is already on the hunter and the key is white again:

![Oak's wireless open on A HUNTER, 27 steps away, with the OAK key no longer lit](after-answered.png)

A phone, played by touch only. The same key is the tray's OAK button:

| Upright | On its side |
|---|---|
| ![A phone upright: the tray's OAK button is gold](after-ringing-phone-portrait.png) | ![A phone on its side: the tray's OAK button is gold](after-ringing-phone-landscape.png) |

![The tray's OAK button, gold, beside LOOK, PACK, TEAM and MAP](after-key-phone-close.png)

## Ask about the thing in front of you

Walk up to a thing, face it and press O. The set opens on that thing and Oak
says one line about it. With your back to it, the call is the call it always
was.

| Back to the bike | Facing the bike |
|---|---|
| ![The player with their back to a bike: the set opens on the job](before-bike.png) | ![The player facing the bike: the set opens on WAY HOME and Oak says "That bike takes you home. Hop on when you're ready."](after-bike.png) |

| The glittering grass | A Pokémon sat on a cache | A gate a gym's badge opens |
|---|---|---|
| ![GLITTER: "Ooh! Something rare is hiding in there. Go on in!"](after-glitter.png) | ![TREASURE: "That WEEDLE is sitting on treasure!"](after-guard.png) | ![SAFARI ROAD: "Locked! The SOUL BADGE opens it. Win it at the GYM!"](after-gate.png) |

On a phone:

| Upright, at a bike | On its side, at a gate |
|---|---|
| ![A phone upright, the set open on the bike in front](after-bike-phone-portrait.png) | ![A phone on its side, the set open on PYLON PATH](after-gate-phone-landscape.png) |

What Oak says of each:

| In front of you | Oak says |
|---|---|
| A bike, a boat, a PIDGEOT or a minecart | "That bike takes you home. Hop on when you're ready." |
| The same, when the job can only go home on another ride | "That bike takes you home, but it can't carry the case!" |
| The glittering grass | "Ooh! Something rare is hiding in there. Go on in!" |
| A wild Pokémon sat on a cache, from up to three steps off | "That WEEDLE is sitting on treasure!" |
| A gate a trainer holds | "Locked! A trainer nearby has the key. Win the battle to get it." |
| A gate a gym's badge opens | "Locked! The SOUL BADGE opens it. Win it at the GYM!" |
| A locked box | "Locked! A LOCKPICK opens it." (with one in the pack: "Your LOCKPICK opens it!") |

Two lines are not the board's word for word, because the board's were not true
everywhere. The board had "That big POKéMON is sitting on treasure!", and the
first guard the check met was a WEEDLE, so Oak names it. And the board's
"A trainer nearby has the key" is false at five of the vale's seven such gates:
they are held by a gym leader a long walk away, and their own caption asks for
the badge, so Oak does too.

## How these were made

A test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build --base=/escape-from-pallet-town-web/`)
served locally, and `tools/playtest/oakWireless.mjs` against it, one browser at
a time:

- the ring: `--raids=4 --at=3 --hunter=9`, then the same with `--phone=portrait`
  and `--phone=landscape`. It brings the hunters out and fails unless Oak's key
  is lit, no box is up, the key has stopped shaking and is still lit two seconds
  on, O opens the set on the hunter, and the key is then white again.
- the thing in front: `--raids=4 --at=3 --level=30 --face=glitter,guard,ride,gate,box`,
  and the same on both phones. It stands the player in front of each, first
  with their back to it (no key may be made for it) and then facing it (the
  set must open on it, with Oak's line). The glitter is laid only for a team
  strong enough to meet what is in it, which is what `--level=30` is for.

`before-ringing.png` is the same moment from the build before this change
(`--hunter=9` on the compass pull request's build).
