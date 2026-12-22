// The tops of the trees after dark, however the player got there: put down in a raid, fallen into it
// out of the pit, back from a fight, back from the bag. A crown is drawn over the figures, so the night
// is laid on it by a second copy of itself (`WorldScene`, `canopy-night`), and one that is not is the
// brightest thing in a dark town (22 Dec 2026). Fails if any crown on the screen is in daylight.
// `HOUR=23` is the player's hour, and `LANDS=<insertion>` is where.
const HOUR = Number(process.env.HOUR ?? 23);
const LANDS = process.env.LANDS;

const zoneFor = (hour) => {
  let ahead = (hour - new Date().getUTCHours() + 24) % 24;
  if (ahead > 14) ahead -= 24;
  return ahead === 0 ? 'Etc/UTC' : `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`;
};

export default async ({ page, GAME, deploy, world, press, wait, until, sceneIs, film, fight, battle }) => {
  await page.send('Emulation.setTimezoneOverride', { timezoneId: zoneFor(HOUR) });
  await deploy({ raids: 1, missions: 0, level: 7, starter: 'Charmander', stash: ['poke-ball:5'], pack: ['poke-ball:5'], errands: ['medicine-bag'], ...(LANDS ? { insertion: LANDS } : {}) });
  const failures = [];
  console.log(`     drawn by ${(await page.evaluate(`${GAME}.renderer.type`)) === 1 ? 'Canvas' : 'WebGL'}`);
  const quiet = async () => {
    for (let i = 0; i < 14 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
    await wait(300);
  };
  /** Every crown on the screen, read off the picture itself: the night's own wash lets no green past 110 of 255. */
  const look = async (name) => {
    await film(60);
    await page.evaluate(`(() => {
      window.__crowns = null;
      const w = ${GAME}.scene.getScene('world');
      ${GAME}.renderer.snapshot((image) => {
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0);
        const { scrollX, scrollY, zoom } = w.cameras.main;
        const tiles = [];
        for (const layer of ['canopy', 'brim']) {
          const rows = w.currentMap.layers[layer].tiles;
          for (let y = Math.ceil(scrollY / 16); y < Math.floor((scrollY + image.height) / 16); y += 1) {
            for (let x = Math.ceil(scrollX / 16); x < Math.floor((scrollX + image.width) / 16); x += 1) {
              if ((rows[y]?.[x] ?? -1) < 0) continue;
              const { data } = context.getImageData(Math.round(x * 16 - scrollX), Math.round(y * 16 - scrollY), 16, 16);
              let bright = 0;
              for (let i = 0; i < data.length; i += 4) if (data[i + 1] > 125) bright += 1;
              tiles.push({ layer, x, y, tile: rows[y][x], bright: bright / 256 });
            }
          }
        }
        window.__crowns = { zoom, tiles };
      });
    })()`);
    for (let i = 0; i < 40 && !(await page.evaluate('window.__crowns !== null')); i += 1) await wait(100);
    const seen = await page.evaluate('window.__crowns');
    const bright = seen.tiles.filter((each) => each.bright > 0.4);
    const layers = await world(`(() => {
      const { x, y } = w.currentTile;
      return w.children.list.map((each, index) => ({ each, index })).filter(({ each }) => /^(canopy|brim)/.test(each.layer?.name ?? '') && x >= each.x / 16 - 24 && x < each.x / 16 + 88 && y >= each.y / 16 - 16 && y < each.y / 16 + 80)
        .map(({ each, index }) => { const one = each.layer.data.flat().find((tile) => tile.index >= 0); return [each.layer.name, 'at ' + index, 'depth ' + each.depth, each.visible ? 'seen' : 'HIDDEN', 'alpha ' + each.alpha, 'filter ' + each.cameraFilter, 'flags ' + each.renderFlags, 'tint ' + one?.tint.toString(16) + (one?.tintFill ? ' filled' : '') + ' ' + one?.alpha].join(', '); });
    })()`);
    const night = await world(`JSON.stringify({ tile: w.currentTile, map: w.currentMap.id, washing: w.raidNight?.washing ?? null, wash: w.nightWash(), waiting: w.chunkStream.waiting })`);
    console.log(`${bright.length === 0 ? 'ok  ' : 'FAIL'} ${name}: ${bright.length} of ${seen.tiles.length} crown tiles are in daylight ${JSON.stringify(bright.slice(0, 6))}`);
    console.log(`     ${night}`);
    for (const layer of layers) console.log(`     ${layer}`);
    if (seen.tiles.length === 0) failures.push(`${name}: no crown on the screen to look at`);
    if (bright.length > 0) failures.push(name);
  };

  await quiet();
  await look('put down in the raid');
  await world(`(() => { const { returnLocation, ...rest } = w.raidCarriage(); w.scene.start('world', { ...rest, droppedIn: true }); return 1; })()`);
  await until(sceneIs('world'), 'the fall');
  await film(300);
  await wait(9000);
  await quiet();
  await look('fallen out of the pit');
  await press('KeyB', 600);
  await until(sceneIs('bag'), 'the bag');
  await press('Escape', 600);
  await until(sceneIs('world'), 'the raid again');
  await look('back from the bag');
  await fight({ speciesId: 'pidgey', level: 2 }, 0.5);
  // RUN, at the foot of the four on the right.
  await press('ArrowDown', 200);
  await press('ArrowRight', 200);
  for (let i = 0; i < 40 && !(await page.evaluate(sceneIs('world'))); i += 1) await press('Space', 400);
  if (await page.evaluate(sceneIs('world'))) {
    await quiet();
    await look('back from a fight');
  } else console.log(`     the fight did not end: ${await battle('b.mode')}`);
  console.log(failures.length === 0 ? 'PASS: every tree is in the night' : `FAIL: ${failures.join('; ')}`);
  if (failures.length > 0) process.exitCode = 1;
};
