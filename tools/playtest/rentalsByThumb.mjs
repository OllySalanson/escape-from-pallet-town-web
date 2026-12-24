// The daily rentals taken with a thumb's OK alone, on a phone: three balls and FIGHT.
//
//   node tools/playtest/rentalsByThumb.mjs <test-mode build url> <out dir>
//
// OK is a SPACE (`src/game/ui/touchPad.ts`), and SPACE was FIGHT on every card, so
// nobody on a phone could take a ball with it (24 Dec 2026).
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';
const [url, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const phone = DEVICES.small;
const browser = await launchBrowser({ window: { width: phone.width, height: phone.height } });
try {
  const page = await browser.openPage(`${url}?testmode=pixels`);
  await emulateDevice(page, phone);
  const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: 60_000 });
  await until(sceneIs('title'), 'the title');
  const at = (selector) => page.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return b && b.width ? [b.x + b.width / 2, b.y + b.height / 2] : null; })()`);
  const ok = async () => { await touchTap(page, ...(await at('.touch-pad .tp-ok'))); await sleep(500); };
  await touchTap(page, 60, 300);
  await sleep(500);
  if (!(await page.evaluate(sceneIs('base')))) await ok();
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the starter');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  await page.evaluate(`${GAME}.scene.getScene('base').openDojoCounter()`);
  await until(`document.querySelector('.dojo-counter [data-mode="rental"]') !== null`, 'the counter');
  await page.evaluate(`document.querySelector('.dojo-counter [data-mode="rental"]').click()`);
  await until(`document.querySelector('.dojo-counter [data-rental]') !== null`, 'the rentals');
  await sleep(700);
  const state = () => page.evaluate(`JSON.stringify({ on: document.activeElement?.dataset?.rental ?? (document.activeElement?.matches('[data-fight]') ? 'FIGHT' : document.activeElement?.className), team: ${GAME}.scene.getScene('dojo-counter')?.rentalTeam, says: document.querySelector('.dojo-counter .px-keys, .dojo-counter footer')?.innerText ?? null, touch: document.body.classList.contains('touch-play') })`);
  const right = async () => { const [x, y] = await at('.touch-pad .tp-dpad'); const width = await page.evaluate(`document.querySelector('.touch-pad .tp-dpad').getBoundingClientRect().width`); await touchTap(page, x + width * 0.34, y); await sleep(400); };
  // Every arrow the pad sends, and whether it is a held one's repeat: on a slow machine a tap's end can come late.
  await page.evaluate(`window.__arrows = []; window.addEventListener('keydown', (event) => { if (event.key.startsWith('Arrow')) window.__arrows.push(event.repeat ? 'held' : 'press'); }, true)`);
  const next = async (ball) => {
    for (let presses = 0; presses < 6; presses += 1) {
      const { on, team } = JSON.parse(await state());
      if (/^[a-z]+$/.test(on ?? '') && !team.includes(on)) return;
      await right();
    }
    throw new Error(`never reached ball ${ball}: ${await state()}, ${await page.evaluate('window.__arrows.join(" ")')}`);
  };
  console.log('opened', await state());
  await page.screenshot(`${out}/0-opened.png`);
  for (let ball = 1; ball <= 3; ball += 1) {
    await ok();
    console.log(`OK ${ball}`, await state());
    await page.screenshot(`${out}/${ball}-ok.png`);
    console.log('     arrows', await page.evaluate('window.__arrows.splice(0).join(" ")'));
    if (ball < 3) await next(ball + 1);
  }
  await ok();
  await sleep(2500);
  const fighting = await page.evaluate(sceneIs('battle'));
  await page.screenshot(`${out}/4-fight.png`);
  console.log(fighting ? 'ok   three balls and FIGHT, by one thumb' : `FAIL no fight: ${await state()}`);
  if (!fighting) process.exitCode = 1;
} finally {
  await browser.close();
}
