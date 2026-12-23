// Every wood, roof and piece of cloud on the raid's map, looked at from beside it: what colour each tile
// on the screen is drawn in, written down, so a browser with no WebGL can be held to one that has it
// (`--compare` below). `HOUR=23` is the player's hour, `KEEP=<file>` is where the colours go.
//
//   node tools/playtest/feel/moments/everyTop.mjs --compare <with WebGL.json> <without.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const HOUR = Number(process.env.HOUR ?? 23);
const PLACES = Number(process.env.PLACES ?? 22);
const MAPS = (process.env.MAPS ?? 'greystone-vale').split(',');
/** Missions home: at two the portal's cloud is over most of the vale, and at twelve it has gone. */
const MISSIONS = Number(process.env.MISSIONS ?? 12);

const zoneFor = (hour) => {
  let ahead = (hour - new Date().getUTCHours() + 24) % 24;
  if (ahead > 14) ahead -= 24;
  return ahead === 0 ? 'Etc/UTC' : `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`;
};

/** Where to stand: the screens of the map with the most of each sort of top on them, and a tile to stand on in each. */
const WHERE = `(() => {
  const { layers, width, height } = w.currentMap;
  const found = [];
  for (const [sort, names] of [['crowns', ['canopy', 'brim']], ['roofs', ['roof', 'roofGround']]]) {
    const screens = [];
    for (let top = 0; top < height; top += 20) for (let left = 0; left < width; left += 30) {
      let count = 0;
      for (const name of names) for (let y = top; y < Math.min(height, top + 20); y += 1) for (let x = left; x < Math.min(width, left + 30); x += 1) if ((layers[name].tiles[y]?.[x] ?? -1) >= 0) count += 1;
      if (count < 4) continue;
      let stand = null, near = Infinity;
      for (let y = top; y < Math.min(height, top + 20); y += 1) for (let x = left; x < Math.min(width, left + 30); x += 1) {
        const away = Math.abs(x - left - 15) + Math.abs(y - top - 10);
        if (away < near && !w.collisionData[y][x] && (layers.roof.tiles[y]?.[x] ?? -1) < 0 && (layers.roofGround.tiles[y]?.[x] ?? -1) < 0) { near = away; stand = { x, y }; }
      }
      if (stand) screens.push({ sort, count, stand });
    }
    screens.sort((a, b) => b.count - a.count);
    // Spread over the map rather than the thickest wood many times.
    const step = Math.max(1, Math.floor(screens.length / ${PLACES / 2}));
    found.push(...screens.filter((_, i) => i % step === 0).slice(0, ${PLACES / 2}));
  }
  return found;
})()`;

/** The colour every tile on the screen is drawn in, and which of the map's layers has something there. */
const COLOURS = (GAME) => `(() => {
  window.__tiles = null;
  const w = ${GAME}.scene.getScene('world');
  ${GAME}.renderer.snapshot((image) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const { scrollX, scrollY } = w.cameras.main;
    const { layers } = w.currentMap;
    const tiles = {};
    for (let y = Math.ceil(scrollY / 16); y < Math.floor((scrollY + image.height) / 16); y += 1) {
      for (let x = Math.ceil(scrollX / 16); x < Math.floor((scrollX + image.width) / 16); x += 1) {
        const [px, py] = [Math.round(x * 16 - scrollX), Math.round(y * 16 - scrollY)];
        const sum = [0, 0, 0];
        for (let dy = 0; dy < 16; dy += 1) for (let dx = 0; dx < 16; dx += 1) for (let i = 0; i < 3; i += 1) sum[i] += data[((py + dy) * image.width + px + dx) * 4 + i];
        const sort = ['roof', 'roofGround', 'brim', 'canopy'].find((name) => (layers[name].tiles[y]?.[x] ?? -1) >= 0) ?? 'other';
        tiles[x + ',' + y] = [sort, ...sum.map((each) => Math.round(each / 256))];
      }
    }
    window.__tiles = tiles;
  });
})()`;

export default async ({ page, GAME, deploy, world, wait, until, sceneIs, film }) => {
  await page.send('Emulation.setTimezoneOverride', { timezoneId: zoneFor(HOUR) });
  await deploy({ raids: MISSIONS + 1, missions: MISSIONS, level: 8, starter: 'Charmander' });
  const drawnBy = (await page.evaluate(`${GAME}.renderer.type`)) === 1 ? 'Canvas' : 'WebGL';
  // The maps put away for now have the roofs somebody can walk in under (`world/mapRoster.ts`), and are kept fit to come back.
  const places = [];
  for (const mapId of MAPS) {
    if (mapId !== 'greystone-vale') {
      await world(`(() => { const { returnLocation, ...rest } = w.raidCarriage(); w.scene.start('world', { ...rest, returnLocation: { mapId: '${mapId}', position: { x: 20, y: 20 }, facing: 'down' } }); return 1; })()`);
      await wait(700);
      await until(sceneIs('world'), mapId);
    }
    places.push(...(await world(WHERE)).map((each) => ({ mapId, ...each })));
  }
  const kept = [];
  for (const { mapId, sort, stand } of places) {
    await world(`(() => { const { returnLocation, ...rest } = w.raidCarriage(); w.scene.start('world', { ...rest, returnLocation: { mapId: '${mapId}', position: ${JSON.stringify(stand)}, facing: 'down' } }); return 1; })()`);
    await wait(700);
    await until(sceneIs('world'), `the map at ${stand.x},${stand.y}`);
    await wait(500);
    await film(30);
    await page.evaluate(COLOURS(GAME));
    for (let i = 0; i < 40 && !(await page.evaluate('window.__tiles !== null')); i += 1) await wait(100);
    kept.push({ mapId, sort, stand, tiles: await page.evaluate('window.__tiles') });
  }
  if (process.env.KEEP) writeFileSync(process.env.KEEP, JSON.stringify({ drawnBy, hour: HOUR, places: kept }));
  const lit = await world('JSON.stringify(w.nightWash())');
  console.log(`looked at ${kept.length} places at ${HOUR}:00 drawn by ${drawnBy}, under ${lit}`);
};

/** How far apart two browsers' pictures of the same places are, sort by sort. */
const compare = (one, other) => {
  const [first, second] = [one, other].map((file) => JSON.parse(readFileSync(file, 'utf8')));
  const sorts = {};
  for (const [i, place] of first.places.entries()) {
    const twin = second.places[i];
    for (const [at, [sort, ...colour]] of Object.entries(place.tiles)) {
      const theirs = twin?.tiles[at];
      const count = (sorts[sort] ??= { looked: 0, off: 0, worst: 0, at: null });
      count.looked += 1;
      const off = theirs ? Math.max(...colour.map((each, k) => Math.abs(each - theirs[k + 1]))) : 255;
      if (off > 12) count.off += 1;
      if (off > count.worst) Object.assign(count, { worst: off, at: `${place.mapId} ${at}, picture ${i}` });
    }
  }
  console.log(`${first.hour}:00, ${first.places.length} places, ${first.drawnBy} beside ${second.drawnBy}`);
  for (const [sort, { looked, off, worst, at }] of Object.entries(sorts)) console.log(`  ${sort.padEnd(11)} ${off} of ${looked} tiles in another colour, the worst ${worst} of 255 at ${at}`);
  return Object.entries(sorts).filter(([sort]) => sort !== 'other').reduce((sum, [, { off }]) => sum + off, 0);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === '--compare') {
  const off = compare(process.argv[3], process.argv[4]);
  console.log(off === 0 ? 'PASS: every top is the same colour in both' : `FAIL: ${off} tiles of a top are not`);
  process.exitCode = off === 0 ? 0 : 1;
}
