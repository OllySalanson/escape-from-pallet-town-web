# The LIBRARY BOOK is holding a house up

HERMIT BRACKEN borrowed a book from THE GREAT LIBRARY forty years ago and never brought it back. It used to lie in the grass of his glade, and he stood three steps off it and never turned his head.

Now his house is standing on it. There is a lamp on behind the door, soap coming out of the window, and somebody singing.

Pull the book out. The corner drops, and the whole front of the house comes off and down on top of you. **You are stood where the doorway was.** And there he is.

![The book comes out from under the corner of the hut, the front of it falls on the player with the doorway round them, and the hermit is behind it in the bath, sees them, and draws the curtain](whole.gif)

| | Before: a book on the ground | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

He looks at you for exactly as long as you stand there reading about a book. Then the curtain comes across.

![The curtain is across, and he says it is occupied](occupied.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/hermitHut.mjs <build url> <out> [--way=take|side|tap|reload] [--phone=portrait|small] [--still]
    node tools/playtest/hermitHut.mjs <build url of main> <out> --before
