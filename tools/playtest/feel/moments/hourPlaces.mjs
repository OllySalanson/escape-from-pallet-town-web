// What the hour lies on in a raid, a picture of each: the town square, a wood walked under, a
// hill's own top, the edge of the portal's cloud, and a fight on the grass there. All but the
// ground is over the figures and takes the hour's light a way of its own (`base/harbourLight.ts`),
// so a new light is looked at in every one of them. `HOUR=day|dusk|night` is the raid's.
import { mkdirSync } from 'node:fs';

const { HOUR = 'dusk', OUT = '.' } = process.env;

export default async ({ page, deploy, world, press, wait, until, sceneIs, film, fight }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  mkdirSync(OUT, { recursive: true });
  const quiet = async () => {
    for (let i = 0; i < 14 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
    await wait(600);
  };
  const look = async (name) => {
    await quiet();
    await film(30);
    await page.screenshot(`${OUT}/${name}.png`);
  };
  /** In the raid again at the hour asked for, stood here. */
  const stand = async (at) => {
    await world(`(() => {
      const { plan } = w.runSession;
      Object.assign(plan, { night: '${HOUR}' === 'night', conditions: { ...plan.conditions, hour: '${HOUR}' } });
      const { returnLocation, ...rest } = w.raidCarriage();
      w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: ${JSON.stringify(at)}, facing: 'down' } });
      return 1;
    })()`);
    await until(sceneIs('world'), 'the raid');
    await wait(1500);
  };
  await quiet();
  const places = await world(`(() => {
    const { layers, interiors } = w.currentMap;
    const here = { ...w.currentTile };
    const over = (x, y) => (layers.canopy.tiles[y]?.[x] ?? -1) >= 0 || (layers.brim.tiles[y]?.[x] ?? -1) >= 0;
    const cloudy = (x, y) => w.raidCloudView?.over({ x, y }) ?? false;
    /** The nearest open tile with the most of something on the screen round it. */
    const most = (is, away = 60) => {
      let best = null;
      for (let y = here.y - away; y <= here.y + away; y += 1) for (let x = here.x - away; x <= here.x + away; x += 1) {
        if (cloudy(x, y) || w.isBlocked({ x, y })) continue;
        let score = 0;
        for (let dy = -5; dy <= 5; dy += 1) for (let dx = -8; dx <= 8; dx += 1) if (is(x + dx, y + dy)) score += 1;
        if (score > 0 && score < 150 && (!best || score > best.score)) best = { score, at: { x, y } };
      }
      return best?.at ?? null;
    };
    const lid = interiors[0]?.roof;
    let hill = null;
    for (let dy = 0; lid && dy < 6 && !hill; dy += 1) for (let x = lid.x; x < lid.x + lid.width && !hill; x += 1) if (!w.isBlocked({ x, y: lid.y + lid.height + dy })) hill = { x, y: lid.y + lid.height + dy };
    return { square: here, wood: most(over), hill, cloud: most(cloudy) };
  })()`);
  for (const [name, at] of Object.entries(places)) {
    console.log(`${name}: ${at ? `${at.x},${at.y}` : 'none on this map'}`);
    if (!at) continue;
    await stand(at);
    await look(name);
  }
  await stand(places.square);
  await quiet();
  await fight({ speciesId: 'pidgey', level: 2 });
  await film(30);
  await page.screenshot(`${OUT}/fight.png`);
};
