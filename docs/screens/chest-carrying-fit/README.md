# A carried thing's card fits THE CHEST's foot

Pick a thing up in THE CHEST (or YOUR THINGS) and the card at the foot says "Carrying", the thing's name and what it does. The card is 40 units tall. "Carrying" stands on a line of its own, and what the thing does took two more lines under the name: four lines in all. "Carrying" stood over the card's top edge and the end of the description hung below its foot. That happened at 360x740, 800x600 and 1280x800 alike. Only a phone held sideways, whose card is wide enough for the description on one line, was whole.

While a thing is carried, the description now keeps to one line, ending in an ellipsis where it is longer. It was read in full on the card before the thing was picked up. Measured on a pixels build, the words now stand inside the card at all four sizes (360x740: 382-418 in a card at 380-420, where they were 376-424).

| | |
|-|-|
| `before-360x740.png` | main, a 360x740 phone, a POKé BALL picked up |
| `after-360x740.png` | the same, with this change |
| `before-and-after-1280x800.png` | 1280x800, main above and this change below |

These came from a short driver that opens THE CHEST over the harbour (`BaseScene.openThings(undefined, true)`), taps the POKé BALL in the chest with `touchTap`, and photographs the card. It also reads the bounds of the card and its words.
