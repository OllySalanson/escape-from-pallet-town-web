# One way of lettering

**The feeling:** the player goes from a fight to a map to a menu and never notices the writing, because it is all one hand.

Olly, 22 Dec 2026, of the new missions' writing: it "reads differently". It did. A menu is set by the browser from the
font itself, one clear dot between letters. The map, a fight, the films and the title are stamped by the game
(`src/game/ui/pixelText.ts`), which left two. So one sentence came out a quarter longer on a map than on a menu, and looked
like a second typeface.

The same sentence on a map, in a fight and on a menu, before on the left and after on the right:

![](the-same-sentence.png)

- **One dot between letters**, everywhere at the two sizes the game is read at: the font's own spacing, 0.08 of its size, where
  the code said 0.125. Many lines that took two rows now take one.
- **POKéMON is written one way**, FireRed's, with a small é. It was POKéMON in a fight and POKÉMON on the title, on the phrase
  list and on every menu, because a screen that makes its words capitals makes the é one too. The font's capital É is now
  drawn as its small one, so nobody has to remember.
- **Oak's radio** keeps his two sentences on two rows, though both would now fit on one, and never says a line of more than
  72 letters, though two rows would now hold it.

| | Before | After |
|---|---|---|
| The title | ![](before-title-1280x720.png) | ![](after-title-1280x720.png) |
| A raid | ![](before-same-map-1280x720.png) | ![](after-same-map-1280x720.png) |
| A fight | ![](before-fight-1280x720.png) | ![](after-fight-1280x720.png) |
| Tall phone, the title | ![](before-title-412x915.png) | ![](after-title-412x915.png) |
| Tall phone, a raid | ![](before-same-map-412x915.png) | ![](after-same-map-412x915.png) |
| Tall phone, a fight | ![](before-fight-412x915.png) | ![](after-fight-412x915.png) |
| Small phone, the title | ![](before-title-375x667.png) | ![](after-title-375x667.png) |
| Small phone, a raid | ![](before-same-map-375x667.png) | ![](after-same-map-375x667.png) |
| Small phone, a fight | ![](before-fight-375x667.png) | ![](after-fight-375x667.png) |

The sentence was put into the raid's box, the fight's box and the pack's help line by the driver; everything else is as a
player meets it. The glyphs were cut again with `node tools/pixelText/bakeGlyphs.mjs` after the change.
