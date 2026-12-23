# Everybody who has asked you for something

FAVOURS was a page of rows until 22 Dec 2026: HOME, IN HAND, WANTS A WORD and DONE, with a name to a row.

**What you see.** Press O anywhere in the harbour, and they come up round you, on the very ground you are standing on,
each with what they lost over their head. A blue thought is a thing still out there. One that shines is a thing you have
for them, and they hop. A '!' has something to ask you. Everybody you have already helped stands behind.

**What you do.** Look at any of them, with the arrows, a mouse or a finger. You and your partner turn to them, and the
foot of the screen says where the thing is, how much of your pack it takes, and what they give you for it. Somebody you
have helped holds theirs up.

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

![They come up round you](round-you.gif)

| The first favour of all, before | After |
| --- | --- |
| ![](before-1280x720-first.png) | ![](after-1280x720-first.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

| Somebody you helped | And on a small phone | On its side |
| --- | --- | --- |
| ![](after-1280x720-helped.png) | ![](after-375x667-helped.png) | ![](after-915x360.png) |

Everybody is 44 pixels or more to a finger, and the arrows reach every one of them.

## How they were made

`tools/playtest/favourList.mjs` against a test-mode build, filmed on GitHub's machines with
`tools/playtest/filmOnline.mjs`: `--window=1280x720`, `--device=portrait`, `--device=small` and `--device=landscape`, and
`--moves` for the film, which holds the page's clock and moves it on 40ms to a picture. `--before` photographs the page
that stood there on `main`.
