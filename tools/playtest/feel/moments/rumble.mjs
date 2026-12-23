// What a phone is asked to buzz on a landing, a walk, a blow given and one taken, then the switch in SETTINGS.
// A headless browser has no motor, so `navigator.vibrate` is one that writes down what it was asked.
export default async ({ page, deploy, world, battle, wait, film, press, fight, GAME }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await page.evaluate(`(() => { window.__buzz = []; Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (pattern) => { window.__buzz.push([pattern].flat().join('-')); return true; } }); return 1; })()`);
  // The pad's own tick is 8.
  const said = async (what) => console.log(`${what}:`, (await page.evaluate('window.__buzz.splice(0)')).filter((each) => each !== '8').join(', ') || 'nothing');
  await world(`(() => { const { returnLocation, ...rest } = w.raidCarriage(); w.scene.start('world', { ...rest, droppedIn: true }); return 1; })()`);
  await wait(1500);
  await said('a landing');
  for (const way of ['ArrowLeft', 'ArrowRight']) await press(way, 300);
  await wait(300);
  await said('walking');
  await fight({ speciesId: 'squirtle', level: 12 }, 0.5);
  await said('a fight beginning');
  await battle(`(() => { const { moves } = b.state.enemy.pokemon; moves.splice(0, moves.length, ...moves.filter((move) => /BUBBLE/i.test(move.base.name))); })()`);
  await press('Space', 300);
  await press('Space', 1100);
  await said('a small hit given');
  await press('Space', 1100);
  await said('a super effective hit taken');
  // Past the blink, so what is behind SETTINGS is the fight and not a white shape.
  await wait(700);
  await page.evaluate(`(() => { ${GAME}.scene.pause('battle'); return 1; })()`);
  // SETTINGS on this phone, then where nothing can buzz, then in two other windows: a picture of each.
  const settings = async (where) => {
    await page.evaluate(`(() => { ${GAME}.scene.stop('controls'); return 1; })()`);
    await wait(200);
    await page.evaluate(`(() => { ${GAME}.scene.run('controls', { view: 'settings', onClose: () => undefined }); return 1; })()`);
    await wait(400);
    console.log(`SETTINGS on ${where} has the switch:`, await page.evaluate(`Boolean(document.querySelector('[data-thing=rumble]'))`));
    await film(30);
  };
  const windowOf = async (width, height, phone) => {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: phone });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: phone });
    await wait(400);
  };
  await settings('this phone');
  await page.evaluate(`document.querySelector('[data-thing=rumble]')?.click()`);
  await film(30);
  await said('turned off');
  await page.evaluate(`document.querySelector('[data-thing=rumble]')?.click()`);
  await said('turned on again');
  const buzzer = (given) => page.evaluate(`(() => { window.__vibrate ??= navigator.vibrate; Object.defineProperty(navigator, 'vibrate', { configurable: true, value: ${given ? 'window.__vibrate' : 'undefined'} }); return 1; })()`);
  await buzzer(false);
  await settings('a phone whose browser cannot buzz, as no iPhone can');
  await buzzer(true);
  await windowOf(375, 667, true);
  await settings('a small phone');
  await windowOf(1280, 720, false);
  await settings('a laptop');
};
