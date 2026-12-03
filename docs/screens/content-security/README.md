# The page's content safety rule

The security review of 3 Dec 2026 (F6) found the page had no content safety
rule, and GitHub Pages can send no headers. The rule is now a meta tag written
into `index.html` by the dev server and the build alike
(`tools/contentSecurity/policy.ts`). Nothing on screen changes; these pictures
show the parts that could have broken still working under it.

- `bot-check-desktop.png`, `bot-check-phone.png`: Cloudflare's own bot check,
  loaded and drawn under the rule on the dev server (1280x800, and 390x844 as a
  phone). Headless, Cloudflare asks to tick the box; it does exactly the same
  with the rule bypassed (`Page.setBypassCSP`), so the rule is not why.
- `build-desktop-yard.png`, `build-phone-feedback.png`: a test-mode build
  served as Pages serves it (`pagesLikeServer.mjs`), played from the title
  through a new game into the yard, a walk, and the FEEDBACK panel, on desktop
  and as a phone. No violation either way.

How they were made, in the WSL headless Chromium (`fm-browser.sh`), one
browser at a time:

- `node tools/playtest/botCheck.mjs <dev url> <dir> --port=<cdp port> [--phone] [--real]`:
  the FEEDBACK send, a console score and the map maker's SEND behind the bot
  check, against an in-browser stand-in for the game's project (nothing reaches
  production), then the review's payload put into the page. Desktop and phone:
  every promise kept, no violation, the payload refused (`script-src-attr`).
- `node tools/playtest/contentSecurity.mjs <cdp port> <build url> <dir> [phone]`:
  the build, as above. Desktop and phone: no violation, the payload refused.
