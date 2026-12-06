# The pit seen whole over the rim's card on a phone held upright

On a phone held upright (412x915) the rim's card stands along the foot of the
game, with room above it for the portal, the pit seen whole with its lights.
The portal was never drawn. Round the touch pad the menu layer stands a little
in from the game's left edge, and the hall told a card down the side from one
along the foot by that edge (`BaseScene.panelCover`). So it read the card as
covering the whole game, and kept the old look round to the way in: a curve of
the pit's edge.

Now the hall asks whether the rim's card is down the side (`data-rim-side`,
set by `HubScene.dockPanel`) and leaves the portal the room above it.

- `before-412x915.png`, `after-412x915.png`.

Made with `node tools/playtest/menusAudit.mjs <test-mode build url> <out> --phone=portrait --only=hall-rim --veteran --fit`.
A smaller phone (375x667) has no room for the portal above the card and is
unchanged.
