# Full screen on a phone

Olly, 3 Dec 2026: "the web version needs like a full screen tap so that it
makes the URL bar go away and then yeah you got the canvas with the buttons on
the side still but just you don't have the URL bar there."

Before, a phone had no way to full screen that anyone would find: the controls
bar's FULL SCREEN tile is never shown by touch, and the only other way was a
row inside SETTINGS.

## What changed

- **The first tap goes full screen.** The first touch of a page, wherever it
  lands, puts the page full screen, address bar and all, with the pad and the
  game laid out in the new room as for any resize. Once a page: a player who
  swipes out is not put back while they play.
- **A FULL SCREEN button in the top corner** across from SOUND, SETTINGS and
  FEEDBACK: top left upright, the top of the buttons' column on its side. Its
  corners point out to go in and in to come out. Pressing it to come out is
  remembered, and the first tap then leaves the page alone.
- **An iPhone has no full screen**, so there the button shows a card of the two
  presses that put the game on the home screen, drawn as Safari draws them:
  the share button, then Add to Home Screen. From the home screen the game
  opens with no browser round it (`manifest.webmanifest`), and the button is
  gone.

Nothing the thumbs or eyes have learned moves: the game, the d-pad, OK and
BACK, the three icons and the trays stand where they stood
(`touchLayout.test.ts`).

## Pictures

An Android phone upright (412x915):

| Before | After | After the first tap |
| --- | --- | --- |
| ![](before-android-upright.png) | ![](after-android-upright.png) | ![](after-android-upright-after-touch.png) |

On its side (915x412):

| Before | After |
| --- | --- |
| ![](before-android-sideways.png) | ![](after-android-sideways.png) |

An iPhone in Safari (390x844), the button pressed:

| Before | After |
| --- | --- |
| ![](before-iphone.png) | ![](after-iphone-card.png) |

The browser is headless, so it has no address bar to lose: what the pictures
show is the button and its two faces. Played on the same pages, the first tap
put the page full screen (`document.fullscreenElement` set), the button took it
out and wrote `window` as the choice, and pressed again put it back; on the
iPhone the card opened at the button and went at the next touch elsewhere.

## How to make them again

A production build served as Pages serves it, Android Chrome's user agent,
touch emulation and a device pixel ratio of 2, with real touches
(`Input.dispatchTouchEvent`) on the d-pad and the button. For the iPhone the
page is opened with the Fullscreen API taken away and Safari's
`navigator.standalone` put in, which is what an iPhone's Safari has. The
before pictures are the same driver against a build of the commit before.
