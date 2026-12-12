# The two gardeners agree

Nia, in the usability test of 12 Dec 2026: two gardeners in Millbrook's orchard
contradict each other. The picker calls "Berries! Help yourself!", and a few
steps along ORCHARDIST BEA said "Those are my apples, and that is my good ladder."

Now BEA agrees with the picker, and says what she will fight for:
"Berries are free. My ladder isn't!"

| | laptop, 1280x720 | phone, 412x915 |
|---|---|---|
| before | ![before](before-laptop.png) | ![before](before-portrait.png) |
| after | ![after](after-laptop.png) | ![after](after-portrait.png) |

Made with `tools/playtest/orchardistBea.mjs` against a test-mode build
(`VITE_EPTW_TEST_MODE=1 npx vite build`, served under the Pages subpath), once
from `main` and once from this branch:

    node tools/playtest/orchardistBea.mjs <test-mode build url> after-laptop.png laptop
    node tools/playtest/orchardistBea.mjs <test-mode build url> after-portrait.png portrait
