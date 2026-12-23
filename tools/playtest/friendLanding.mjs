// Two friends jump into one raid, and come down side by side
// (`src/game/raidRoom/friendLanding.ts`).
//
//   node tools/playtest/friendLanding.mjs <pixels test-mode build url> <out dir>
//        [--jo=portrait|small|..] [--apart] [--before] [--film]
//
// SAM is on a laptop and JO on a phone: two tabs of one browser on the local
// stand-in (`?harbour=local`), so not one message reaches the live project,
// each with a save of their own as two devices have. SAM makes the room, JO
// types its code, both stand at the rim, and they go over the edge together -
// or with `--apart` JO goes once SAM is down. Both games are then stepped side
// by side, a frame of each in turn, so the first second is the same every time.
//
// It fails if they share a tile, if either is not in the other's picture the
// moment both are down, if neither puts a hand up, or if a partner stands on
// anybody. `--before` reports a build from before it; `--film` keeps every
// frame of both screens rather than the four that matter.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, WHOLE_HARBOUR, goOver, openFriendRoom, openHallPanel, sceneIs, takePokemon, walkIntoBase } from './deploy.mjs';
import { nameTab, page as harbour } from './friendTabs.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendLanding.mjs <pixels test-mode build url> <out dir> [--jo=portrait] [--apart] [--before] [--film]');
const phone = args.find((arg) => arg.startsWith('--jo='))?.slice(5) ?? 'portrait';
const [apart, before, film] = ['--apart', '--before', '--film'].map((flag) => args.includes(flag));
mkdirSync(out, { recursive: true });

const FRAME_MS = 50;
/** How long both are watched for once the last of them is down. */
const WATCHED_MS = 3000;
const LAPTOP = { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };
const W = `${GAME}.scene.getScene('world')`;
const NOON = `(() => { const Real = Date; const at = new Real(); at.setHours(12, 0, 0, 0); const shift = at.getTime() - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); } static now() { return Real.now() + shift; } }; })();`;
/** Two tabs share one browser's storage. The game's own keys are kept a drawer to a player; the stand-in's are what they share. */
const ownSave = (name) => `(() => { const mine = (key) => (String(key).startsWith('escape-from-pallet-town') ? '${name}/' + key : key);
  for (const each of ['getItem', 'setItem', 'removeItem']) { const was = Storage.prototype[each]; Storage.prototype[each] = function (key, ...rest) { return was.call(this, mine(key), ...rest); }; } })();`;
const LOOKS = {
  SAM: null,
  JO: { head: 'hiker-hat', top: 'plain-tee', legs: 'plain-trousers', body: 'hiker-gear' },
};

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults.push(what);
};

/** Where everybody is on this screen: the player and their partner, and the other player as they are drawn. */
const SEEN = `(() => { const w = ${W}; if (!w?.sys.isActive() || !w.currentTile) return { up: false };
  const view = w.cameras.main.worldView; const drawn = [...(w.friendFigures?.drawn?.values() ?? [])][0];
  const down = !w.arrival || w.arrival.landed; const partner = w.partner?.place; const tileOf = (s, dx, dy) => ({ x: Math.round((s.x + dx) / 16), y: Math.round((s.y + dy) / 16) });
  return { up: true, down, me: { ...w.currentTile }, partner: partner?.out ? { ...partner.tile } : null, drop: w.player.y,
    friend: drawn && down ? { x: drawn.sprite.x, y: drawn.sprite.y, tile: { ...(w.friendFiguresShown[0]?.tile ?? {}) }, named: drawn.name.visible, hand: Boolean(drawn.wave),
      partner: drawn.heel?.sprite.visible ? tileOf(drawn.heel.sprite, 8, 8) : null,
      inView: drawn.sprite.visible && drawn.sprite.x >= view.x && drawn.sprite.y >= view.y && drawn.sprite.x + 16 <= view.right && drawn.sprite.y + 16 <= view.bottom } : null }; })()`;

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const player = async (name, starter, device) => {
    const tab = await browser.openPage('about:blank', { init: `${NOON}${ownSave(name)}${nameTab(name)}` });
    await emulateDevice(tab, device);
    // The one behind plays on as a phone in somebody else's hand does.
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    const front = () => tab.send('Page.bringToFront');
    const step = (count, ms = 100) => tab.evaluate(`${GAME}.stepFrames(${count}, ${ms})`);
    const wait = async (ms) => {
      await step(Math.max(1, Math.ceil(ms / 100)));
      await sleep(15);
    };
    const press = async (code) => {
      await tab.keyDown(code);
      await step(1);
      await tab.keyUp(code);
      await step(1);
    };
    const until = async (expression, what = expression) => {
      for (let guard = 0; guard < 600; guard += 1) {
        const value = await tab.evaluate(expression);
        if (value) return value;
        await wait(100);
      }
      throw new Error(`${name} never saw ${what}`);
    };
    const title = async () => {
      await tab.waitFor(`${GAME} && ${sceneIs('title')}`, { timeoutMs: 60_000, what: `${name}'s title` });
      await tab.evaluate(`${GAME}.pauseLoop()`);
      await wait(1000);
    };
    const intoTheBase = async () => {
      for (let guard = 0; guard < 60 && !(await tab.evaluate(sceneIs('base'))); guard += 1) {
        await tab.evaluate(`document.querySelector('[data-name-away]')?.click()`);
        await press('Space');
        await wait(500);
      }
      await until(sceneIs('base'), 'the harbour');
    };
    await front();
    await tab.send('Page.navigate', { url: harbour(url) });
    await title();
    await intoTheBase();
    await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.(${JSON.stringify(starter)}) === true`, 'the starters');
    await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
    // Every mission home, so the board and the pit are theirs to go to and nobody has a word to say first.
    await tab.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress = (${WHOLE_HARBOUR})(save.raidProgress);
      p.firstContractExtracted = true; p.pokedexOwned = [...new Set([...(p.pokedexOwned ?? []), 16])];
      p.raidRecord = { 'greystone-vale': { deployed: 4, extracted: 4, wiped: 0 } };
      const look = ${JSON.stringify(LOOKS[name])}; if (look) { p.look = look; p.wardrobe = Object.values(look); }
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await tab.send('Page.reload', {});
    await sleep(500);
    await title();
    await intoTheBase();
    return { name, tab, front, step, wait, press, until, starter };
  };
  const toTheBoard = async (who) => {
    await who.front();
    await walkIntoBase(who.tab, 'raid-arena', { hallOnly: true, press: who.press, until: who.until, wait: who.wait });
    await openFriendRoom(who.tab, { press: who.press, settle: who.wait });
  };
  const toTheRim = async (who) => {
    await who.front();
    await openHallPanel(who.tab, 'bench', { press: who.press, until: who.until, wait: who.wait });
    await who.until(takePokemon(who.starter), `${who.starter} on the bench`);
    await openHallPanel(who.tab, 'rim', { press: who.press, until: who.until, wait: who.wait });
  };

  const sam = await player('SAM', 'charmander', LAPTOP);
  await toTheBoard(sam);
  await sam.until(`(() => { const b = document.querySelector('[data-room-map]'); if (!b) return false; b.click(); return true; })()`, 'a map to make a room on');
  const code = await sam.until(`document.querySelector('[data-room-code]')?.textContent.trim() || null`, 'the code');
  console.log(`SAM made room ${code}`);

  const jo = await player('JO', 'squirtle', DEVICES[phone]);
  await toTheBoard(jo);
  await jo.tab.evaluate(`(() => { const field = document.querySelector('[data-room-form] .px-field'); field.value = ${JSON.stringify(code)}; field.dispatchEvent(new Event('input', { bubbles: true })); field.form.requestSubmit(); })()`);
  await jo.until(`document.querySelector('[data-room-friend]')?.textContent.includes('SAM')`, 'SAM in the room');
  await sam.until(`document.querySelector('[data-room-friend]')?.textContent.includes('JO')`, 'JO in the room');
  await toTheRim(sam);
  await toTheRim(jo);

  // Over the edge, and from here on the two games are stepped a frame at a time each.
  const over = async (who) => {
    await who.front();
    await goOver(who.tab, { press: who.press, until: who.until, wait: who.wait });
  };
  let frame = 0;
  const hands = { SAM: false, JO: false };
  const named = { SAM: false, JO: false };
  const both = async () => {
    await sam.step(1, FRAME_MS);
    await jo.step(1, FRAME_MS);
    // A message between the two is real time, and a stepped game's is not.
    await sleep(10);
    const seen = { SAM: await sam.tab.evaluate(SEEN), JO: await jo.tab.evaluate(SEEN) };
    for (const name of ['SAM', 'JO']) {
      hands[name] ||= seen[name].friend?.hand === true;
      named[name] ||= seen[name].friend?.named === true;
    }
    if (film && (seen.SAM.up || seen.JO.up)) {
      const number = String(frame).padStart(4, '0');
      await sam.front();
      await sam.tab.screenshot(`${out}/film-sam-${number}.jpg`);
      await jo.front();
      await jo.tab.screenshot(`${out}/film-jo-${number}.jpg`);
      frame += 1;
    }
    return seen;
  };
  const picture = async (name) => {
    for (const who of [sam, jo]) {
      await who.front();
      await who.tab.screenshot(`${out}/${name}-${who.name.toLowerCase()}.png`);
    }
  };
  const down = async (names) => {
    for (let guard = 0; guard < 600; guard += 1) {
      const seen = await both();
      if (names.every((name) => seen[name].down)) return seen;
    }
    throw new Error(`never saw ${names.join(' and ')} down`);
  };

  await over(sam);
  if (apart) {
    await down(['SAM']);
    for (let ms = 0; ms < 2500; ms += FRAME_MS) await both();
    await picture('1-sam-is-down');
  }
  await over(jo);
  // What SAM sees of JO coming, for as long as JO is on the way.
  const heights = [];
  let first = null;
  for (let guard = 0; guard < 600 && !first; guard += 1) {
    const seen = await both();
    if (seen.SAM.down && seen.SAM.friend) heights.push(seen.SAM.friend.tile.y * 16 - seen.SAM.friend.y);
    if (heights.length === 5 && apart) await picture('2-jo-comes-down');
    if (seen.SAM.down && seen.JO.down) first = seen;
  }
  if (!first) throw new Error('never saw them both down');
  await picture('3-both-down');
  console.log(`SAM's screen: ${JSON.stringify(first.SAM)}`);
  console.log(`JO's screen: ${JSON.stringify(first.JO)}`);

  const { me: s } = first.SAM;
  const { me: j } = first.JO;
  check(s.x !== j.x || s.y !== j.y, `they come down on two tiles: SAM ${s.x},${s.y}, JO ${j.x},${j.y}`);
  check(Math.abs(s.x - j.x) + Math.abs(s.y - j.y) <= 2 && s.y === j.y, 'side by side');
  check(first.SAM.friend?.inView === true, 'SAM sees JO the moment they are both down');
  check(first.JO.friend?.inView === true, 'JO sees SAM the moment they are both down');
  if (apart) check(heights.some((height) => height > 60), `JO comes down out of the sky on SAM's screen: ${heights.slice(0, 16).join(' ')}`);

  let last = first;
  for (let ms = 0; ms < WATCHED_MS; ms += FRAME_MS) {
    last = await both();
    if (ms === 400) await picture('4-hello');
  }
  check(hands.JO, "SAM's hand is up on JO's screen");
  check(hands.SAM, "JO's hand is up on SAM's screen");
  check(named.SAM && named.JO, 'each is named over their head');
  await picture('5-after');
  const same = (a, b) => a && b && a.x === b.x && a.y === b.y;
  check(!same(last.SAM.partner, last.JO.me) && !same(last.JO.partner, last.SAM.me), "nobody's partner stands on the other");
  check(!same(last.SAM.partner, last.JO.partner), 'nor on the other partner');
  check([last.SAM.friend, last.JO.friend].every((friend) => friend?.partner?.y === friend?.tile.y), "each friend's partner is at their side, and not on their head");
  console.log(`after: SAM ${JSON.stringify(last.SAM)}`);
  console.log(`after: JO ${JSON.stringify(last.JO)}`);
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(`${faults.length} FAULTS`);
  process.exitCode = 1;
}
