// PACK and TEAM on a raid (`scenes/BagScene.ts`): the bag put down open where
// the player stands and the team round it. Photographs it and plays it by keys
// on a laptop, or by finger on a phone:
//
//   - B, ENTER, ENTER is a POTION in whoever is hurt (PACK, tap, tap by
//     finger), the raid clock where it was;
//   - X puts a thing down in front of the bag, and one press has it back;
//   - P opens it on the team; one press sends somebody out first; E looks
//     closer; the key that opened it shuts it.
//
// Six on the raid and a full pack, one of them caught and riding home in it;
// `--alone` is a first raid, a partner and what a new save is given. `--grass`
// stands them on the nearest lawn, off the town square, first. `--before`
// photographs a build from before 22 Dec 2026, which had a panel for each.
//
//   node tools/playtest/packDown.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait] [--alone] [--insertion=id] [--grass] [--before]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = DEVICES[option('device')];
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const alone = args.includes('--alone');
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const SLOW_MS = 60_000;
const browser = await launchBrowser({ window: { width, height } });
const page = await browser.openPage('about:blank');
const world = `${GAME}.scene.getScene('world')`;
const PACK = '#screens .menu-overlay.bag-menu';

const fail = (why) => {
  throw new Error(`packDown: ${why}`);
};
const press = async (code, settle = 350) => {
  await page.tap(code, 60);
  await sleep(settle);
};
const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: SLOW_MS });
const click = async (text) => {
  await until(
    `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
    `button ${text}`,
  );
  await sleep(350);
};
const tap = async (selector, settle = 450) => {
  const at = await centreOf(page, selector);
  if (!at) fail(`nothing to tap at ${selector}`);
  await touchTap(page, at[0], at[1]);
  await sleep(settle);
};
let shots = 0;
const shot = async (name) => {
  shots += 1;
  await page.screenshot(`${out}/${String(shots).padStart(2, '0')}-${name}.png`);
};
const count = (itemId) => page.evaluate(`${world}.bag.count(${JSON.stringify(itemId)})`);
const health = () => page.evaluate(`${world}.party.pokemon.map((p) => p.currentHp).join(',')`);
const order = () => page.evaluate(`${world}.party.pokemon.map((p) => p.name).join(',')`);
const clock = () => page.evaluate(`${world}.runSession.manager.remainingMs()`);
/** Where every hunter is, and what it is about: they stand still while it is open, as the clock does. */
const hunters = () => page.evaluate(`JSON.stringify((${world}.hunterPackHere()?.hunters ?? []).map((h) => [h.id, h.position, h.mode, h.stepMs, h.timerMs]))`);
const cursor = () => page.evaluate(`JSON.stringify({ ...document.activeElement?.dataset })`);
const foot = () => page.evaluate(`document.querySelector('${PACK} [data-hand-card]')?.innerText.replace(/\\s+/g, ' ') ?? ''`);

try {
  if (phone) await emulateDevice(page, phone);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  const kinds = ['potion:2', 'antidote:1', 'poke-ball:3', 'great-ball:1', 'thunder-stone:1', 'tm40-aerial-ace:1', 'leftovers:1'];
  await deploy(page, url.href, {
    press: (code) => press(code, 220),
    click,
    until,
    wait: sleep,
    starter: 'Charmander',
    insertion: option('insertion'),
    ...(alone ? {} : { level: '14', team: ['pikachu:15', 'pidgeotto:16', 'nidorino:15', 'geodude:13', 'psyduck:12'], stash: kinds, pack: kinds }),
  });
  await until(sceneIs('world'), 'the raid');
  await sleep(1500);
  for (let box = 0; box < 20 && (await page.evaluate(`${world}.dialogBox.visible`)); box += 1) {
    await press('Space', 500);
  }
  if (args.includes('--grass')) {
    // The nearest open ground that is none of what they landed on: a lawn is several tiles, and so is paving.
    const off = await page.evaluate(`(() => { const w = ${world}; const { x: ox, y: oy } = w.currentTile; const [under, overlay] = [w.currentMap.layers.ground.tiles, w.currentMap.layers.overlay.tiles];
      const ground = (x, y) => ((overlay[y]?.[x] ?? -1) >= 0 ? overlay[y][x] : under[y]?.[x]);
      const round = (x, y, reach) => { const all = []; for (let dy = -reach; dy <= reach; dy += 1) for (let dx = -reach; dx <= reach; dx += 1) all.push([x + dx, y + dy]); return all; };
      const landed = new Set(round(ox, oy, 3).map(([x, y]) => ground(x, y)));
      const [best] = round(ox, oy, 40)
        .filter(([x, y]) => round(x, y, 1).every(([nx, ny]) => w.collisionData[ny]?.[nx] === false) && round(x, y, 2).every(([nx, ny]) => ground(nx, ny) !== undefined && !landed.has(ground(nx, ny))))
        .sort(([ax, ay], [bx, by]) => Math.hypot(ax - ox, ay - oy) - Math.hypot(bx - ox, by - oy));
      if (!best) return null;
      const up = w.player.y - oy * 16;
      w.currentTile = { x: best[0], y: best[1] };
      w.setPlayerPosition(best[0] * 16, best[1] * 16 + up);
      return best; })()`);
    if (!off) fail('no other ground near the landing');
    await sleep(900);
  }
  // A raid a few fights in: two of them hurt, one poisoned, one down - and, with a team, one caught and riding home.
  await page.evaluate(`(() => { const party = ${world}.party.pokemon;
    party[0].currentHp = Math.ceil(party[0].maxHp * ${alone ? 0.4 : 0.8});
    if (!${alone}) { party[1].currentHp = 5; party[2].primaryStatus = 'poison'; party[3].currentHp = 0; party[0].giveHeldItem('quick-claw'); ${world}.runSession.manager.caughtPokemonValue.push(party[5]); }
  })()`);
  const stoppedAt = await clock();
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
  await shot('raid');

  if (before) {
    await press('KeyB', 900);
    await shot('pack');
    await press('Enter', 600);
    await shot('pack-who-for');
    await press('Escape');
    await press('Escape', 600);
    await press('KeyP', 900);
    await shot('team');
  } else {
    // By finger or by key, and how many presses it was.
    const pad = (code) => `.controls-bar [data-key="${code}"], [data-touch-key="${code}"], [data-key="${code}"]`;
    const wasHealth = await health();
    let presses = 0;
    if (phone && (await centreOf(page, pad('KeyB')))) {
      await tap(pad('KeyB'), 900);
    } else {
      await press('KeyB', 900);
      if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    }
    presses += 1;
    await until(`Boolean(document.querySelector('${PACK} [data-pack-ground], ${PACK} .bag-pack'))`, 'the bag on the ground');
    const down = await clock();
    const hunted = await hunters();
    await shot('pack');
    console.log(`opened on ${await cursor()} - ${await foot()}`);
    await (phone ? tap(`${PACK} [data-item="potion"]`) : press('Enter'));
    presses += 1;
    await shot('who-for');
    console.log(`choosing ${await cursor()} - ${await foot()}`);
    const hurt = await page.evaluate(`document.activeElement?.dataset?.member ?? null`);
    if (hurt === null) fail(`nobody is under the cursor: ${await cursor()}`);
    await sleep(300);
    await (phone ? tap(`${PACK} [data-target="${hurt}"]`) : press('Enter'));
    presses += 1;
    await shot('given');
    const nowHealth = await health();
    if (nowHealth === wasHealth) fail(`the POTION went nowhere: ${wasHealth}`);
    console.log(`a POTION in ${presses} presses: ${wasHealth} -> ${nowHealth}`);
    if ((await clock()) !== down) fail('the raid clock ran');
    if ((await hunters()) !== hunted) fail('a hunter moved');

    // Put down, and had back.
    const thing = 'poke-ball';
    const had = await count(thing);
    await page.evaluate(`document.querySelector('${PACK} [data-item="${thing}"]')?.focus()`);
    await sleep(200);
    await (phone ? tap(`${PACK} [data-hand="drop"]`) : press('KeyX'));
    if ((await count(thing)) !== had - 1) fail(`${thing} was not put down`);
    await shot('put-down');
    const find = `${PACK} [data-take][data-kind="${thing}"]`;
    if (!(await centreOf(page, find))) fail(`${thing} is not on the ground`);
    if (!phone) {
      await page.evaluate(`document.querySelector('${find}').focus()`);
      await sleep(200);
    }
    await shot('on-the-ground');
    await (phone ? tap(find) : press('Enter'));
    if ((await count(thing)) !== had) fail(`${thing} did not come back`);
    if (!alone) {
      await page.evaluate(`document.querySelector('${PACK} [data-item="tm40-aerial-ace"]')?.focus()`);
      await sleep(200);
      await shot('a-disc');
      await page.evaluate(`document.querySelector('${PACK} [data-item="great-ball"]')?.focus()`);
      await sleep(200);
      await shot('a-ball');
    }

    // The team, by its own key.
    await (phone ? tap(`${PACK} [data-close]`, 700) : press('Escape', 600));
    if (await page.evaluate(sceneIs('bag'))) fail(`${phone ? 'the X' : 'ESC'} did not shut it`);
    const openTeam = async () => {
      if (phone && (await centreOf(page, pad('KeyP')))) await tap(pad('KeyP'), 900);
      else await press('KeyP', 900);
    };
    await openTeam();
    await shot('team');
    console.log(`P opened on ${await cursor()} - ${await foot()}`);
    if (!alone) {
      const was = await order();
      if (phone) {
        await tap(`${PACK} [data-member="1"]`);
        await shot('team-second');
        await tap(`${PACK} [data-hand="act"]`);
      } else {
        await page.evaluate(`document.querySelector('${PACK} [data-member="1"]').focus()`);
        await sleep(200);
        await shot('team-second');
        await press('Enter');
      }
      const now = await order();
      if (now.split(',')[0] !== was.split(',')[1]) fail(`the second did not go first: ${now}`);
      await shot('goes-first');
    }
    await (phone ? tap(`${PACK} [data-hand="act"], ${PACK} [data-hand="look"]`) : press(alone ? 'Enter' : 'KeyE'));
    await shot('look');
    await (phone ? tap(`${PACK} [data-close]`) : press('Escape'));
    await (phone ? tap(`${PACK} [data-close]`, 700) : press('KeyP', 700));
    if (await page.evaluate(sceneIs('bag'))) fail(`${phone ? 'the X' : 'P'} did not shut it`);
    const shut = await clock();
    console.log(`the clock: ${Math.round(stoppedAt)} -> ${Math.round(down)} open -> ${Math.round(shut)} shut`);
  }
  console.log(`ok ${shots} pictures`);
} catch (error) {
  await page.screenshot(`${out}/99-stuck.png`).catch(() => undefined);
  throw error;
} finally {
  await browser.close();
}
