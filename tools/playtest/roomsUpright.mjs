// The harbour's rooms and yard as a phone held upright sees them, drawn twice over, and
// as any other window sees them, drawn as they always were
// (`src/game/base/harbourZoom.ts`). Each room is photographed on its mat, then
// again after the player has walked three tiles up it, so a room bigger than
// the screen is seen following them, and once its keeper has been tapped and is
// talking, so the dialogue box is seen at its size. Map tooltips are on, so
// the captions of what stands near are up and their size can be judged. With
// `yard` the harbour out of doors is photographed where CONTINUE stands the
// player, and the way mark is logged: on the floor, or the arrow at the edge.
// `room@other` comes into a room up or down its stairs from `other`, standing
// on its stair mat, as THE BOLTHOLE's two floors are walked between. Each
// picture logs where the player is drawn across the screen (`drawn`), in the
// screen's own pixels, so a figure at its edge is a number as well as a look.
//
//   node tools/playtest/roomsUpright.mjs <url> <out dir> --save=file.json [--device=iphone|desktop|iphone-landscape|...]
//        [--rooms=yard,yard@23:36,pokemon-centre,oaks-lab,bolthole,bolthole@bolthole-upstairs]
//
// <url> is a test-mode build (`?testmode=pixels` is added). On a phone nothing
// here sends a key: a key would take it out of touch play and hide its pad. The room
// is reached by starting the base scene in it, as backing out of a keeper's
// screen does, and on a phone the walk is the pad's up arrow held by a finger.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const [url, out, ...flags] = process.argv.slice(2);
if (!url || !out) {
  throw new Error('usage: roomsUpright.mjs <url> <out dir> --save=file.json [--device=iphone] [--rooms=a,b]');
}
const flag = (name) => flags.find((each) => each.startsWith(`--${name}=`))?.slice(name.length + 3);
const deviceName = flag('device') ?? 'iphone';
const device = DEVICES[deviceName];
if (!device) {
  throw new Error(`unknown device ${deviceName}`);
}
const savePath = flag('save');
if (!savePath) {
  throw new Error('--save=file.json is needed: a save past the first missions, so every room is open');
}
const save = JSON.parse(readFileSync(savePath, 'utf8'));
const rooms = (flag('rooms') ?? 'pokemon-centre,oaks-lab,bolthole').split(',');
mkdirSync(out, { recursive: true });

const base = `${GAME}.scene.getScene('base')`;
/** A tile's walk, `STEP_DURATION_MS` in `src/game/movement/stepClock.ts`. */
const STEP_MS = 150;
const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
try {
  const page = await browser.openPage(null, {
    save,
    init: `localStorage.setItem('escape-from-pallet-town.map-tooltips', 'on');`,
  });
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  // CONTINUE, chosen as a tap on its row would choose it.
  await page.evaluate(`(() => { const t = ${GAME}.scene.getScene('title'); t.choice = 'continue'; t.chooseSelected(); })()`);
  await page.waitFor(`${sceneIs('base')} && ${base}.ready`, { timeoutMs: 90_000, what: 'the harbour after CONTINUE' });
  await sleep(1500);

  // A finger on a phone, the mouse at a desk.
  const pointAt = async (x, y) => {
    if (device.touch) {
      await touchTap(page, x, y);
      return;
    }
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      await sleep(40);
    }
  };

  const shoot = async (name) => {
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(out, `${name}.png`), data);
    // And where the way mark stands, if one is out: on the floor, or the arrow at the screen's edge.
    const camera = await page.evaluate(`(() => { const b = ${base}; const c = b.cameras.main; const mark = b.yardWayMark;
      const way = mark ? { to: mark.spot, edge: mark.edge.visible, floor: mark.floor.visible, at: mark.edge.visible ? [Math.round(mark.edge.x), Math.round(mark.edge.y), Math.round(mark.edge.angle)] : null } : null;
      const captions = b.worldLabels.map((label) => [label.caption.split('\\n')[0], label.shown() ? 'shown' : label.speaking ? 'speaking, not seated' : 'silent', label.subject]);
      const body = b.player.getBounds();
      const drawn = { left: Math.round((body.x - c.worldView.x) * c.zoom), right: Math.round((body.right - c.worldView.x) * c.zoom), screen: Math.round(c.width) };
      return { zoom: c.zoom, view: [c.worldView.x, c.worldView.y, c.worldView.width, c.worldView.height].map(Math.round), cameras: b.cameras.cameras.length, player: b.currentTile, drawn, way, captions }; })()`);
    console.log(`${name}: ${join(out, `${name}.png`)}  ${JSON.stringify(camera)}`);
  };

  for (const id of rooms) {
    // `yard` is the harbour out of doors, where CONTINUE stood the player, and
    // `yard@x:y` stands them on that tile, as a door out of a room does.
    const yard = id === 'yard' || id.startsWith('yard@');
    const at = id.startsWith('yard@') ? id.slice(5).split(':').map(Number) : null;
    const [room, stairsFrom] = yard ? [null, null] : id.split('@');
    const start = at
      ? `{ at: { x: ${at[0]}, y: ${at[1]} } }`
      : yard
        ? '{}'
        : `{ room: ${JSON.stringify(room)}${stairsFrom ? `, stairsFrom: ${JSON.stringify(stairsFrom)}, throughDoor: true` : ''} }`;
    await page.evaluate(`void ${base}.scene.restart(${start})`);
    await page.waitFor(`${sceneIs('base')} && ${base}.ready && ${yard ? `!${base}.room` : `${base}.room?.id === ${JSON.stringify(room)}`}`, { timeoutMs: 30_000, what: `the ${id}` });
    await sleep(1500);
    await shoot(`${id.replace(/[@:]/g, '-')}-${deviceName}`);
    if (at || stairsFrom) continue;
    // Three tiles up the room, by the pad's up arrow on a phone and the key at a desk.
    if (device.touch) {
      const pad = await page.evaluate(`(() => { const r = document.querySelector('.tp-dpad')?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height * 0.15] : null; })()`);
      if (!pad) throw new Error('no pad on a phone');
      await touchTap(page, pad[0], pad[1], 3 * STEP_MS - 40);
    } else {
      await page.tap('ArrowUp', 3 * STEP_MS - 40);
    }
    await page.waitFor(`!${base}.targetTile`, { timeoutMs: 20_000, what: `the walk up the ${id} ending` });
    await sleep(900);
    await shoot(`${id.replace(/[@:]/g, '-')}-${deviceName}-walked`);
    // The keeper, tapped: walked up to across the counter, and talking. A tap's
    // tile is read through the camera that draws the room, at its zoom.
    const keeper = await page.evaluate(`(() => {
      const b = ${base}; const k = b.place.room?.room?.keeper; if (!k) return null;
      const c = b.cameras.main; const canvas = b.game.canvas.getBoundingClientRect();
      const sx = (k.position.x * 16 + 8 - c.worldView.x) * c.zoom; const sy = (k.position.y * 16 + 8 - c.worldView.y) * c.zoom;
      return [canvas.left + sx * canvas.width / b.scale.width, canvas.top + sy * canvas.height / b.scale.height];
    })()`);
    if (!keeper) continue;
    await pointAt(keeper[0], keeper[1]);
    await page.waitFor(`${base}.dialogBox.visible || Boolean(${base}.boxQuestion)`, { timeoutMs: 20_000, what: `the ${id} keeper talking after a tap on them` });
    await sleep(1200);
    await shoot(`${id}-${deviceName}-keeper`);
  }
} finally {
  await browser.close();
}
