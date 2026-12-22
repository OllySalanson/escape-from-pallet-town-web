// THE BOLTHOLE KEY in the bag, and X pressed on it: it went on the ground, the arrow
// went on pointing home, and the bike took the player without it (22 Dec 2026).
// Films the bag opened, the key pointed at, X (DROP, by a thumb), and the bag shut.
// Fails unless they still have it.
const KEY = 'bolthole-key';

export default async ({ page, GAME, deploy, world, press, wait, until, sceneIs, film }) => {
  await deploy({ raids: 3, missions: 1, level: 11, starter: 'Charmander', pack: ['potion:2', 'poke-ball:3'], stash: ['potion:2', 'poke-ball:3'] });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  await world(`(w.bag.add('${KEY}', 1), 1)`);
  const phone = await page.evaluate(`matchMedia('(pointer: coarse)').matches`);
  /** A thumb on its button on a phone, which has no keys, and nothing where there is no such button; else the key. */
  const does = async (selector, code) => {
    if (!phone) return page.tap(code, 0);
    const at = await page.evaluate(`(() => { const box = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return box?.width > 0 ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null; })()`);
    if (!at) return false;
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    return page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await film(600);
  await film(900, { 0: () => does('[data-key="KeyB"]', 'KeyB') });
  await until(sceneIs('bag'), 'the bag');
  // Pointed at, however the team and the things lie round it.
  await page.evaluate(`(() => { ${GAME}.scene.getScene('bag').menuOverlay.focus('[data-item="${KEY}"]'); return 1; })()`);
  await film(1500);
  const foot = await page.evaluate(`document.querySelector('[data-hand-card]')?.innerText.replace(/\\s+/g, ' ').trim()`);
  await film(1800, { 0: () => does('[data-hand="drop"]', 'KeyX') });
  await film(1500, { 0: () => does('[data-close]', 'Escape') });
  const has = await world(`w.bag.count('${KEY}')`);
  console.log(`the foot said: ${foot}`);
  console.log(has === 1 ? 'PASS: they still have it' : 'FAIL: it is on the ground');
  if (has !== 1) process.exitCode = 1;
};
