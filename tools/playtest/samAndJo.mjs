// SAM on a laptop and JO on a phone, two friends in one raid room: what
// `friendLanding.mjs` (they come down side by side) and `friendReload.mjs`
// (JO's page reloads in the middle of the raid) start from. Two tabs of one
// browser on the local stand-in (`?harbour=local`), so not one message reaches
// the live project, each with a save of their own as two devices have, and each
// game stepped by the driver.
import { sleep } from './browser.mjs';
import { FRIEND_ROOM_CODE, GAME, MISSION_LADDER, SAVE_KEY, WHOLE_HARBOUR, goOver, openFriendRoom, openHallPanel, sceneIs, takePokemon, walkIntoBase } from './deploy.mjs';
import { nameTab, page as harbour } from './friendTabs.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

export const LAPTOP = { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };
export const W = `${GAME}.scene.getScene('world')`;
const NOON = `(() => { const Real = Date; const at = new Real(); at.setHours(12, 0, 0, 0); const shift = at.getTime() - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); } static now() { return Real.now() + shift; } }; })();`;
/** Two tabs share one browser's storage. The game's own keys are kept a drawer to a player; the stand-in's are what they share. */
const ownSave = (name) => `(() => { const mine = (key) => (String(key).startsWith('escape-from-pallet-town') ? '${name}/' + key : key);
  for (const each of ['getItem', 'setItem', 'removeItem']) { const was = Storage.prototype[each]; Storage.prototype[each] = function (key, ...rest) { return was.call(this, mine(key), ...rest); }; } })();`;
const LOOKS = {
  SAM: null,
  JO: { head: 'hiker-hat', top: 'plain-tee', legs: 'plain-trousers', body: 'hiker-gear' },
};

/** Where everybody is on this screen: the player and their partner, and the other player as they are drawn. */
export const SEEN = `(() => { const w = ${W}; if (!w?.sys.isActive() || !w.currentTile) return { up: false };
  const view = w.cameras.main.worldView; const drawn = [...(w.friendFigures?.drawn?.values() ?? [])][0];
  const down = !w.arrival || w.arrival.landed; const partner = w.partner?.place; const tileOf = (s, dx, dy) => ({ x: Math.round((s.x + dx) / 16), y: Math.round((s.y + dy) / 16) });
  return { up: true, down, me: { ...w.currentTile }, partner: partner?.out ? { ...partner.tile } : null, drop: w.player.y,
    friend: drawn && down ? { x: drawn.sprite.x, y: drawn.sprite.y, tile: { ...(w.friendFiguresShown[0]?.tile ?? {}) }, named: drawn.name.visible, hand: Boolean(drawn.wave),
      partner: drawn.heel?.sprite.visible ? tileOf(drawn.heel.sprite, 8, 8) : null,
      inView: drawn.sprite.visible && drawn.sprite.x >= view.x && drawn.sprite.y >= view.y && drawn.sprite.x + 16 <= view.right && drawn.sprite.y + 16 <= view.bottom } : null }; })()`;

/**
 * SAM and JO in one room, both standing at the pit's edge. `phone` is JO's
 * (`phone.mjs` DEVICES), and SAM's too where they have one. `inHand` is the
 * mission JO is on, by its errand (`deploy.mjs` MISSION_LADDER), with every one
 * before it home and none after: otherwise JO has the whole harbour, as SAM does.
 */
export async function samAndJoAtTheRim(browser, url, phone = 'portrait', samsPhone = null, { inHand = null } = {}) {
  const player = async (name, starter, device, mission = null) => {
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
    /** A thumb on the glass, away from everything: a phone a driver has pressed keys on is a keyboard's until it is touched. */
    const thumb = async () => {
      await front();
      await tab.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 6, y: 6 }] });
      await tab.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await step(2);
    };
    /**
     * Locked in a pocket. A page told it is always looked at is one Chrome will
     * not freeze, and says nothing of it: the count of its own timer is what
     * shows it slept, which \`wake\` gives back.
     */
    const sleepNow = async () => {
      await tab.evaluate('window.__ticks = 0; window.__ticking = setInterval(() => { window.__ticks += 1; }, 100); true');
      await tab.send('Emulation.setFocusEmulationEnabled', { enabled: false });
      await tab.freeze();
    };
    const wake = async () => {
      await tab.thaw();
      const ticks = await tab.evaluate('(() => { clearInterval(window.__ticking); return window.__ticks; })()');
      await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
      return ticks;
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
      // What the page says for itself, and whether it was let in at all: a room the service would not open or be asked for looks the same from here as a friend who is not drawn.
      const says = await tab.evaluate(`(() => { const said = (document.querySelector('.kit-foot, .dialogue-box, .px-help')?.innerText ?? '').replace(/\\s+/g, ' ').trim(); const typed = [...document.querySelectorAll('.friend-block')].map((each) => each.innerText.trim() || '.').join(''); return 'its foot says "' + said + '"' + (typed ? ' and its blocks ' + typed : ''); })()`).catch(() => 'the page has gone');
      throw new Error(`${name} never saw ${what}: ${says}`);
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
      p.reachedInsertions = [...new Set([...(p.reachedInsertions ?? []), 'greystone-vale-stepping-stones', 'greystone-vale-moor-top'])];
      const ladder = ${JSON.stringify(MISSION_LADDER)}, on = ${JSON.stringify(mission)};
      if (on) { const home = ladder.indexOf(on); p.cloudEarned = home; p.cloudLifted = home; p.reachedInsertions = [];
        p.errands = [...ladder.slice(0, home).map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 })), { id: on, status: 'started', found: 0, lossesHeard: 0, told: true }]; }
      const look = ${JSON.stringify(LOOKS[name])}; if (look) { p.look = look; p.wardrobe = Object.values(look); }
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await tab.send('Page.reload', {});
    await sleep(500);
    await title();
    await intoTheBase();
    return { name, tab, front, step, wait, press, until, title, starter, mission, thumb, sleepNow, wake };
  };
  const toTheBoard = async (who) => {
    await who.front();
    await walkIntoBase(who.tab, 'raid-arena', { hallOnly: true, press: who.press, until: who.until, wait: who.wait });
    await openFriendRoom(who.tab, { press: who.press, settle: who.wait });
  };
  const toTheRim = async (who) => {
    await who.front();
    await who.press('Escape');
    if (!who.mission) {
      await openHallPanel(who.tab, 'bench', { press: who.press, until: who.until, wait: who.wait });
      await who.until(takePokemon(who.starter), `${who.starter} on the bench`);
    }
    await openHallPanel(who.tab, 'rim', { press: who.press, until: who.until, wait: who.wait });
  };

  const sam = await player('SAM', 'charmander', samsPhone ? DEVICES[samsPhone] : LAPTOP);
  await toTheBoard(sam);
  await sam.press('Space');
  const code = await sam.until(FRIEND_ROOM_CODE, 'the code');
  console.log(`SAM made room ${code}`);

  const jo = await player('JO', 'squirtle', DEVICES[phone], inHand);
  await toTheBoard(jo);
  for (const letter of code) await jo.press(`Key${letter}`);
  const isIn = (name) => `[...document.querySelectorAll('.friend-room .friend-name')].some((each) => each.textContent === '${name}')`;
  await jo.until(isIn('SAM'), 'SAM in the room');
  await sam.until(isIn('JO'), 'JO in the room');
  await toTheRim(sam);
  await toTheRim(jo);
  return { sam, jo, code, toTheRim };
}

/** Over the edge. */
export async function over(who) {
  await who.front();
  await goOver(who.tab, { press: who.press, until: who.until, wait: who.wait });
}
