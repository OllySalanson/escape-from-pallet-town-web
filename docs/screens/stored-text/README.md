# Nothing kept in the browser comes back as markup

The security review of 3 Dec 2026 (F2) left markup in the browser's storage
as another page on `ollysalanson.github.io` could: a save to continue, and a
"name given up" that was an image tag with a script on it. Pressing CONTINUE
put it straight into the name screen's sentence, where it ran.

- `before-name-screen.png`: the review's own picture, on `51e981d4`. A
  broken-picture mark sits in the sentence, the script has run, and the name
  field is full of what was left of the tag ("129 of 10 letters").
- `after-name-screen.png`: the same storage on this change. The given-up name
  is not a name the rule allows, so the device has none, and YOUR NAME? asks
  for one as normal. Nothing ran.

Made with `node tools/playtest/storedTextProof.mjs <cdp port> <dev server url> <out dir>`
against `npm run dev` (`?testmode=1&harbour=local`, 960x640), in the WSL
headless Chromium (`fm-browser.sh`). The same run feeds a markup name to the
console's own board (`DeviceBoard`, drawn by `boardRows`): it is dropped as it
is read, and a name handed straight to the board is drawn as words.
