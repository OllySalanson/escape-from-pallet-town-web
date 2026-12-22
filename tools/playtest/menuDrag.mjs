// One mouse rule on every menu (the captain, 28 Nov 2026): hovering shows what
// a thing is, press-drag-release is the only mouse way to move or give it, a
// release leaves nothing picked up, and a click on its own moves nothing. THE
// CHEST was first (`chestPokemon.mjs`); this plays the raid's screens with a
// real mouse - Chrome's own input layer, press, eight moves held, release.
//
//   node tools/playtest/menuDrag.mjs <test-mode build url> <out dir> [--port=CDP port] [--window=WxH] [--screens=pack,...]
//
//   pack  - the raid Pack's squares: a click picks nothing up, a drag moves a
//           piece, the click after a drag is not eaten (B1), a right-click
//           brings no browser menu, TIDY stands clear of the squares (B2), the
//           CARRIED list keeps a whole row above its MORE strip (B3), and the
//           keys still take, carry and put back.
//   use   - the PACK's things onto a Pokémon: a click on a tile opens nothing,
//           a berry dragged onto a hurt Pokémon is eaten, a Potion over one at
//           full health is greyed and let go there is kept with the reason, a
//           drag let go on nothing is put back, a disc dragged onto a pupil
//           chooses it and asks (TEACH), and ENTER still opens the list.
//   party - the raid PARTY: a click on a slot picks nothing up, a slot
//           dragged onto another swaps them, Leftovers dragged from the GEAR
//           strip onto Eevee is given, a berry onto a Pokémon holding one is
//           refused, TAKE dragged back to the strip takes it, a mouse click on
//           GIVE does nothing, the keys line is whole (B6), and ENTER still
//           picks a slot up.
//   daycare - THE DAY-CARE: a click on a tile leaves nobody, a Pokémon he
//           will not take is greyed over the pen and refused with his reason,
//           and one dragged into the pen is left with him.
//   trader - THE TRADER: a click on a tile asks nothing, one he has no trade
//           for is refused with why, and one dragged onto him asks the
//           existing TRADE? question - KEEP IT changes nothing.
//   moves - Learn a move, offered at base for a move waiting on an Eevee
//           that knows four: a click on a move marks nothing, the NEW move
//           dragged onto one marks it and asks FORGET, let go on nothing it
//           marks nothing, and FORGET forgets the one marked.
//   yard  - moving THE SECOND LOCKER in the yard: a click on it chooses
//           nothing, dragged onto its other place it stands there but is not
//           yet put, let go on no place it goes back, the controls bar offers
//           PUT IT and BACK, and PUT IT puts it there.
//   bill  - Bill's counter, armed on a Potion with money in hand: nothing on
//           the card runs past its frame (B7). Buying stays a click, then BUY.
//   prizes - the Prize Window: a fast double-click on a prize asks and buys
//           nothing - the second click is not BUY.
//   team  - YOUR TEAM: a click on a tile takes nobody, a Pokémon dragged from
//           the chest onto the stage joins, a fainted one is refused with why,
//           one dragged onto the lead's spot leads (every other place is
//           `teamChest.mjs`'s), one dragged back onto the
//           chest leaves, the last one cannot, and ENTER still takes one; the
//           stage photographed with four (B4).
//   arena - the Battle Arena counter: in a class, a click on a row brings
//           nobody, a row dragged into YOUR SIDE is brought and back into IN
//           YOUR BOXES left out; in the rentals, one of the six dragged onto
//           YOUR THREE is borrowed, a fourth refused, and one of the three
//           dragged back to the rail is given back.
//   games - the harbour games' "who plays" lists: on POKéMON JUMP a click on a
//           row changes nobody, one jumping dragged back onto the list sits
//           out and dragged onto the line-up jumps again, and one that cannot
//           jump is refused with why; on BERRY PICKING one dragged onto the
//           line-up is the one who picks.
//   search - a cache searched in the raid: a click on a piece's row takes
//           nothing, one dragged onto the controls bar's PACK tile (lit while
//           carried) is packed, and one let go anywhere else stays put.
//
// The harbour's screens play a new save first; the raid's then deploy one.
//
// It plays a test-mode build at its own speed (`?testmode=pixels`), because
// the menus' arming times are game time and a paused loop never lets them pass.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
if (!base) {
  throw new Error('usage: menuDrag.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH] [--screens=pack]');
}
const size = /^(\d+)x(\d+)$/.exec(option('window') ?? '1280x800');
const window = { width: Number(size[1]), height: Number(size[2]) };
const screens = new Set((option('screens') ?? 'team,arena,games,daycare,trader,moves,yard,bill,prizes,pack,use,party,search').split(','));
const RAID_SCREENS = ['pack', 'use', 'party', 'search'];
const HARBOUR_SCREENS = ['team', 'arena', 'games', 'daycare', 'trader', 'moves', 'yard', 'bill', 'prizes'];
const url = new URL(base);
if (!url.searchParams.has('testmode')) url.searchParams.set('testmode', 'pixels');
mkdirSync(outDir, { recursive: true });

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window }) : await launchBrowser({ window });
const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) faults.push(what);
};
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = sleep;
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: url.href });
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 600; guard += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    if (holdMs > 0) await wait(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const shot = async (name) => {
    await wait(250);
    const path = `${outDir}/${name}.png`;
    await page.screenshot(path);
    console.log(`  ${path}`);
  };
  const world = `${GAME}.scene.getScene('world')`;
  const centre = (selector) =>
    page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; })()`);
  const mouse = (type, at, button = 'left') =>
    page.send('Input.dispatchMouseEvent', {
      type,
      x: at.x,
      y: at.y,
      button: at.buttons === 0 ? 'none' : button,
      buttons: at.buttons ?? (type === 'mousePressed' || type === 'mouseMoved' ? (button === 'right' ? 2 : 1) : 0),
      clickCount: type === 'mouseMoved' ? 0 : 1,
    });
  const hover = async (at) => {
    await mouse('mouseMoved', { ...at, buttons: 0 });
    await wait(150);
  };
  const clickAt = async (at, button = 'left') => {
    await mouse('mouseMoved', { ...at, buttons: 0 });
    await mouse('mousePressed', at, button);
    await mouse('mouseReleased', at, button);
    await wait(250);
  };
  /** Presses at one point, carries in eight steps to another, lets go there. */
  const dragBetween = async (from, to) => {
    await mouse('mouseMoved', { ...from, buttons: 0 });
    await mouse('mousePressed', from);
    for (let i = 1; i <= 8; i += 1) {
      await mouse('mouseMoved', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
      await wait(30);
    }
    await mouse('mouseReleased', to);
    await wait(300);
  };
  const carried = () => page.evaluate(`document.querySelectorAll('#screens .px-grid-ghost, #screens .is-carried').length`);

  if (HARBOUR_SCREENS.some((screen) => screens.has(screen))) {
    const BASE = `${GAME}.scene.getScene('base')`;
    const baseReady = `${sceneIs('base')} && ${BASE}.ready`;
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await press('Space');
    await until(sceneIs('base'), 'the starter table');
    await until(`${BASE}?.takeStarterForDriver?.("bulbasaur") === true`, 'the starter');
    await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
    // A Pidgey he would take, a fainted Rattata he would not; a Spearow the
    // Trader wants (for CH'DING) and a Squirtle he has no trade for.
    await page.evaluate(`(() => {
      const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      const partner = save.stash.pokemon[0];
      const more = [['pidgey', 4, 999], ['rattata', 6, 0], ['spearow', 9, 999], ['squirtle', 8, 999]].map(([speciesId, level, currentHp]) => ({
        id: speciesId + '-80',
        pokemon: { ...partner.pokemon, speciesId, level, currentHp, xp: level * level * level, moves: ['Tackle'], nickname: null, heldItemId: null, primaryStatus: null },
      }));
      save.stash.pokemon = [...save.stash.pokemon, ...more];
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    })()`);
    await page.send('Page.navigate', { url: url.href });
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await press('Space');
    await until(baseReady, 'the harbour');
    await wait(600);
    const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash`);
    const hubOpen = (view, selector) => async () => {
      await page.evaluate(`${BASE}.openHub({ savedGame: ${BASE}.savedGame, view: '${view}', at: { ...${BASE}.currentTile } })`);
      await until(`Boolean(document.querySelector(${JSON.stringify(selector)}))`, `the ${view} screen`);
      await wait(500);
    };
    const statusSays = () => page.evaluate(`document.querySelector('.hub-menu .px-status-line')?.textContent ?? ''`);
    /** Press on a tile, carry it to `to`, read what `to` is lit as, and let go. */
    const offer = async (fromSelector, toSelector, picture) => {
      const from = await centre(fromSelector);
      const to = await centre(toSelector);
      await mouse('mouseMoved', { ...from, buttons: 0 });
      await mouse('mousePressed', from);
      for (let i = 1; i <= 8; i += 1) {
        await mouse('mouseMoved', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
        await wait(30);
      }
      const lit = await page.evaluate(`document.querySelector(${JSON.stringify(toSelector)})?.className ?? ''`);
      if (picture) await shot(picture);
      await mouse('mouseReleased', to);
      await wait(500);
      return lit;
    };

    /**
     * As `offer`, through a list that scrolls: the source brought into view,
     * then carried to the list's edge until the target scrolls into view
     * (`MenuDrag`'s edge scroll), then onto it. Reads the target's light, lets go.
     */
    const reach = async (fromSelector, toSelector, picture) => {
      await page.evaluate(`document.querySelector(${JSON.stringify(fromSelector)})?.scrollIntoView({ block: 'nearest' })`);
      await wait(200);
      const from = await centre(fromSelector);
      await mouse('mouseMoved', { ...from, buttons: 0 });
      await mouse('mousePressed', from);
      await mouse('mouseMoved', { x: from.x, y: from.y - 12 });
      await wait(200);
      const place = () => page.evaluate(`(() => {
        const target = document.querySelector(${JSON.stringify(toSelector)});
        let pane = target?.parentElement;
        while (pane && !(pane.scrollHeight > pane.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(pane).overflowY))) pane = pane.parentElement;
        const t = target.getBoundingClientRect();
        const p = pane ? pane.getBoundingClientRect() : { top: 0, bottom: innerHeight, left: 0, right: innerWidth };
        return { x: t.x + t.width / 2, y: t.y + Math.min(t.height / 2, 24), top: p.top, bottom: p.bottom, left: p.left, right: p.right };
      })()`);
      let at = await place();
      for (let guard = 0; guard < 80 && (at.y < at.top + 36 || at.y > at.bottom - 36); guard += 1) {
        await mouse('mouseMoved', { x: (at.left + at.right) / 2, y: at.y < at.top + 36 ? at.top + 6 : at.bottom - 6 });
        await wait(120);
        at = await place();
      }
      await mouse('mouseMoved', { x: (at.left + at.right) / 2, y: (at.top + at.bottom) / 2 });
      await wait(150);
      at = await place();
      for (let i = 1; i <= 4; i += 1) {
        await mouse('mouseMoved', { x: at.x, y: at.y });
        await wait(40);
      }
      const lit = await page.evaluate(`document.querySelector(${JSON.stringify(toSelector)})?.className ?? ''`);
      if (picture) await shot(picture);
      await mouse('mouseReleased', at);
      await wait(500);
      return lit;
    };

    if (screens.has('team')) {
      await page.evaluate(`${BASE}.openTeam()`);
      await until(`Boolean(document.querySelector('.team-menu [data-drag-source^="box:"]'))`, 'YOUR TEAM');
      await wait(600);
      const menu = '.team-menu';
      const team = () => page.evaluate(`${GAME}.scene.getScene('team').teamIds.join(',')`);
      const was = await team();
      await shot('team-01-open');
      await clickAt(await centre(`${menu} [data-drag-source="box:spearow-80"]`));
      check((await team()) === was, `a click on Spearow takes nobody (${await team()})`);
      const lit = await offer(`${menu} [data-drag-source="box:spearow-80"]`, `${menu} .team-line`, 'team-02-carried');
      check(/is-drag-target/.test(lit) && (await team()).includes("spearow-80"), `Spearow, the stage lit under it, joins (${await team()})`);
      const fainted = await offer(`${menu} [data-drag-source="box:rattata-80"]`, `${menu} .team-line`);
      check(/is-drag-refused/.test(fainted) && !(await team()).includes('rattata-80'), `the fainted Rattata is greyed over the stage and stays home (${fainted})`);
      check(/fainted/i.test(await page.evaluate(`document.querySelector('${menu} .px-status-line')?.textContent ?? ''`)), 'and the screen says why');
      // Let go over the one standing, it took that one's place; the other is dragged back in front.
      const [leader, second] = (await team()).split(',');
      await offer(`${menu} [data-drag-source="stand:${second}"]`, `${menu} [data-drop-target="stand:${leader}"]`);
      check((await team()).split(',')[0] === second, `${second} dragged onto ${leader} leads (${await team()})`);
      // Two more by ENTER, for the stage with four.
      for (const id of ['pidgey-80', 'squirtle-80']) {
        await page.evaluate(`document.querySelector('${menu} [data-drag-source="box:${id}"]')?.focus()`);
        await wait(150);
        await press('Enter');
        await wait(400);
      }
      check((await team()).split(',').length === 4, `ENTER still takes one: four going (${await team()})`);
      await hover({ x: 5, y: 5 });
      await shot('team-03-four');
      await offer(`${menu} [data-drag-source="stand:spearow-80"]`, `${menu} .team-boxes`);
      check(!(await team()).includes('spearow-80'), `Spearow dragged back onto the chest stays home (${await team()})`);
      for (const id of (await team()).split(',').slice(1)) {
        await offer(`${menu} [data-drag-source="stand:${id}"]`, `${menu} .team-boxes`);
      }
      const last = (await team()).split(',');
      const kept = await offer(`${menu} [data-drag-source="stand:${last[0]}"]`, `${menu} .team-boxes`);
      check(/is-drag-refused/.test(kept) && (await team()) === last.join(','), `the last one going is greyed over the chest and stays (${kept})`);
      await press('Escape');
      await until(`!document.querySelector('${menu}')`, 'YOUR TEAM to close');
      await wait(400);
    }

    if (screens.has('arena')) {
      const counter = `${GAME}.scene.getScene('dojo-counter')`;
      const state = () => page.evaluate(`${counter}.counterState`);
      await page.evaluate(`${BASE}.openDojoCounter()`);
      await until(`Boolean(document.querySelector('.dojo-counter [data-mode="class"]'))`, 'the counter');
      await wait(500);
      await clickAt(await centre('.dojo-counter [data-mode="class"]'));
      await until(`Boolean(document.querySelector('.dojo-counter [data-opponent]'))`, 'the class list');
      await wait(400);
      await clickAt(await centre('.dojo-counter [data-opponent]:not([aria-disabled])'));
      await until(`Boolean(document.querySelector('.dojo-counter [data-drag-source^="dojo:"]'))`, 'the team list');
      await wait(400);
      const menu = '.dojo-counter';
      const keysOver = await page.evaluate(`(() => { const keys = document.querySelector('${menu} .px-keys'); return keys ? keys.scrollWidth - keys.clientWidth : null; })()`);
      check(keysOver !== null && keysOver <= 1, `the team list's keys line is whole (${keysOver}px over)`);
      const before = (await state()).team.join(',');
      const outsider = await page.evaluate(`(() => { const team = ${counter}.counterState.team; return [...document.querySelectorAll('${menu} [data-drag-source^="dojo:"]:not([aria-disabled])')].map((b) => b.dataset.dragSource.slice(5)).find((id) => !team.includes(id)) ?? null; })()`);
      check(outsider !== null, `someone in the boxes could join (${outsider})`);
      await clickAt(await centre(`${menu} [data-drag-source="dojo:${outsider}"]`));
      check((await state()).team.join(',') === before, 'a click on a row brings nobody');
      await offer(`${menu} [data-drag-source="dojo:${outsider}"]`, `${menu} [data-drop-target="side:team"] .px-subheading`, 'arena-01-carried');
      check((await state()).team.includes(outsider), `dragged into YOUR SIDE, ${outsider} is brought (${(await state()).team})`);
      await offer(`${menu} [data-drag-source="dojo:${outsider}"]`, `${menu} [data-drop-target="side:boxes"] .px-subheading`);
      check(!(await state()).team.includes(outsider), 'dragged back into IN THE CHEST, it is left out');
      await press('Escape');
      await wait(400);
      await press('Escape');
      await wait(400);
      await clickAt(await centre(`${menu} [data-mode="rental"]`));
      await until(`Boolean(document.querySelector('${menu} [data-drag-source^="rental:"]'))`, "today's six");
      await wait(500);
      await shot('arena-02a-rentals');
      const six = await page.evaluate(`[...document.querySelectorAll('${menu} [data-drag-source^="rental:"]')].map((b) => b.dataset.dragSource.slice(7))`);
      for (const species of six.slice(0, 3)) {
        await reach(`${menu} [data-drag-source="rental:${species}"]`, `${menu} [data-drop-target="three:loan"]`);
      }
      check((await state()).rentalTeam.join(',') === six.slice(0, 3).join(','), `three dragged onto YOUR THREE are borrowed (${(await state()).rentalTeam})`);
      const fourth = await reach(`${menu} [data-drag-source="rental:${six[3]}"]`, `${menu} [data-drop-target="three:loan"]`, 'arena-02-fourth');
      check(/is-drag-refused/.test(fourth) && (await state()).rentalTeam.length === 3, `a fourth is greyed and refused (${fourth})`);
      await reach(`${menu} [data-drag-source="slot:${six[1]}"]`, `${menu} [data-drop-target="rail:six"]`);
      check(!(await state()).rentalTeam.includes(six[1]), `one of the three dragged back to the rail is given back (${(await state()).rentalTeam})`);
      await shot('arena-03-given-back');
      await press('Escape');
      await wait(400);
      await press('Escape');
      await wait(600);
    }

    if (screens.has('games')) {
      const playing = (menu) => page.evaluate(`[...document.querySelectorAll('${menu} [data-drag-source^="player:"].is-selected')].map((b) => b.dataset.dragSource.slice(7)).join(',')`);
      const rows = (menu, able) => page.evaluate(`[...document.querySelectorAll('${menu} [data-drag-source^="player:"]')].filter((b) => (b.getAttribute('aria-disabled') === 'true') !== ${able}).map((b) => b.dataset.dragSource.slice(7))`);
      const corner = `${GAME}.scene.getScene('game-corner')`;
      await page.evaluate(`${BASE}.openGameCorner('jump')`);
      await until(`${corner}.phase?.kind === 'ready'`, 'POKéMON JUMP ready');
      await wait(500);
      await page.evaluate(`${corner}.openPicker()`);
      const menu = '.game-corner-screen';
      await until(`Boolean(document.querySelector('${menu} [data-drag-source^="player:"]'))`, 'who jumps');
      await wait(600);
      const jumpers = await playing(menu);
      const able = await rows(menu, true);
      const free = able.find((id) => !jumpers.split(',').includes(id));
      if (free) {
        await clickAt(await centre(`${menu} [data-drag-source="player:${free}"]`));
        check((await playing(menu)) === jumpers, `a click on a row changes nobody (${await playing(menu)})`);
      }
      const first = jumpers.split(',')[0];
      if (jumpers.split(',').length > 1) {
        await offer(`${menu} [data-drag-source="player:${first}"]`, `${menu} [data-drop-target="list:home"]`);
        check(!(await playing(menu)).split(',').includes(first), `${first} dragged back onto the list sits out (${await playing(menu)})`);
      } else {
        console.log(`     (only ${first} can jump: nobody to take out)`);
      }
      const into = (await playing(menu)).split(',').includes(first) ? free : first;
      if (into) {
        const lit = await offer(`${menu} [data-drag-source="player:${into}"]`, `${menu} [data-drop-target="lineup:play"]`, 'games-01-jump');
        check((await playing(menu)).split(',').includes(into), `${into} dragged onto the line-up jumps (${lit})`);
      }
      const cannot = (await rows(menu, false)).find((id) => !(jumpers.split(',').includes(id)));
      if (cannot) {
        const greyed = await offer(`${menu} [data-drag-source="player:${cannot}"]`, `${menu} [data-drop-target="lineup:play"]`);
        check(/is-drag-refused/.test(greyed) && !(await playing(menu)).split(',').includes(cannot), `${cannot}, who cannot jump, is greyed over the line-up and refused`);
        check((await page.evaluate(`document.querySelector('${menu} .px-status-line')?.textContent ?? ''`)).length > 0, 'and the list says why');
      }
      await press('Escape');
      await wait(400);
      await press('Escape');
      await wait(600);
      // Berry Picking: one picks; whoever is dragged onto the line-up is the one.
      const berry = `${GAME}.scene.getScene('berry-picking')`;
      await page.evaluate(`${BASE}.openMinigame('berry-picking')`);
      await until(`${berry}.sys.isActive() && ${berry}.phase?.kind === 'ready'`, 'BERRY PICKING ready');
      await wait(500);
      await page.evaluate(`${berry}.openPicker()`);
      await until(`Boolean(document.querySelector('${menu} [data-drag-source^="player:"]'))`, 'who picks');
      await wait(600);
      const picker = await playing(menu);
      const other = (await rows(menu, true)).find((id) => id !== picker);
      if (other) {
        await offer(`${menu} [data-drag-source="player:${other}"]`, `${menu} [data-drop-target="lineup:play"]`, 'games-02-berry');
        check((await playing(menu)) === other, `${other} dragged onto the line-up is the one who picks (${await playing(menu)})`);
      } else {
        console.log('     (only one can pick berries)');
      }
      await press('Escape');
      await wait(400);
      await press('Escape');
      await wait(600);
    }

    if (screens.has('daycare')) {
      await hubOpen('daycare', '.dc-stage')();
      await shot('daycare-01-open');
      await clickAt(await centre('.hub-menu [data-drag-source="daycare:pidgey-80"]'));
      check((await saved()).dayCare == null && (await page.evaluate(sceneIs('hub'))), 'a click on Pidgey leaves nobody');
      const refused = await offer('.hub-menu [data-drag-source="daycare:rattata-80"]', '.hub-menu .dc-stage');
      check(/is-drag-refused/.test(refused), `the pen is greyed under the fainted Rattata (${refused})`);
      check((await saved()).dayCare == null, 'let go there, he takes nothing');
      check((await statusSays()).length > 0, `and says why: "${await statusSays()}"`);
      await shot('daycare-02-refused');
      const lit = await offer('.hub-menu [data-drag-source="daycare:pidgey-80"]', '.hub-menu .dc-stage', 'daycare-03-carried');
      check(/is-drag-over/.test(lit), `the pen is lit under Pidgey (${lit})`);
      await until(`!${sceneIs('hub')}`, 'the yard after leaving');
      check((await saved()).dayCare?.id === 'pidgey-80', 'Pidgey dragged into the pen is left with him');
      await until(baseReady, 'the harbour again');
      for (let guard = 0; guard < 12; guard += 1) {
        if (!(await page.evaluate(`${BASE}.dialogBox?.visible`))) break;
        await press('Space');
        await wait(300);
      }
      await wait(400);
    }

    if (screens.has('trader')) {
      await hubOpen('trades', '.tr-stage')();
      await shot('trader-01-open');
      const before = JSON.stringify((await saved()).pokemon.map((each) => each.id));
      const asking = () => page.evaluate(`Boolean(document.querySelector('.hub-menu [data-trade-confirm]'))`);
      await clickAt(await centre('.hub-menu [data-drag-source="trade:spearow-80"]'));
      check(!(await asking()), 'a click on Spearow asks nothing');
      const refused = await offer('.hub-menu [data-drag-source="trade:squirtle-80"]', '.hub-menu .tr-stage');
      check(/is-drag-refused/.test(refused) && !(await asking()), `Squirtle over him is greyed and asks nothing (${refused})`);
      check((await statusSays()).length > 0, `and he says why: "${await statusSays()}"`);
      const lit = await offer('.hub-menu [data-drag-source="trade:spearow-80"]', '.hub-menu .tr-stage', 'trader-01b-carried');
      check(!/no trade/i.test(await statusSays()), 'and the last refusal is gone from the help bar');
      check(/is-drag-over/.test(lit), `he is lit under Spearow (${lit})`);
      check(await asking(), 'Spearow dragged onto him asks the TRADE? question');
      check(await page.evaluate(`document.activeElement?.matches('[data-deal-cancel]') === true`), 'with the cursor on KEEP IT');
      await shot('trader-02-asks');
      await wait(400);
      await clickAt(await centre('.hub-menu [data-deal-cancel]'));
      check(!(await asking()) && JSON.stringify((await saved()).pokemon.map((each) => each.id)) === before, 'KEEP IT changes nothing');
      // The keyboard is as it was: ENTER on the tile asks.
      await page.evaluate(`document.querySelector('.hub-menu [data-drag-source="trade:spearow-80"]')?.focus()`);
      await wait(150);
      await press('Enter');
      await wait(400);
      check(await asking(), 'ENTER on Spearow still asks');
      await press('Escape');
      await wait(300);
      await press('Escape');
      await wait(400);
    }
    if (screens.has('moves')) {
      // An Eevee knowing four, with BITE waiting: the harbour offers it as a screen opens.
      await page.evaluate(`(() => {
        const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
        const partner = save.stash.pokemon[0];
        save.stash.pokemon.push({ id: 'eevee-81', pokemon: { ...partner.pokemon, speciesId: 'eevee', level: 12, currentHp: 999, xp: 1728, nickname: null, heldItemId: null, primaryStatus: null,
          moves: ['Tackle', 'Tail Whip', 'Sand Attack', 'Quick Attack'], pendingMoves: ['Bite'] } });
        localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
      })()`);
      await page.send('Page.navigate', { url: url.href });
      await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
      await press('Space');
      await until(baseReady, 'the harbour');
      await wait(600);
      await page.evaluate(`${BASE}.openHub({ savedGame: ${BASE}.savedGame, view: 'trades', at: { ...${BASE}.currentTile } })`);
      await until(`Boolean(document.querySelector('.move-chooser-menu [data-drag-source="move:new"]'))`, 'Learn a move');
      await wait(700);
      const menu = '.move-chooser-menu';
      const marked = () => page.evaluate(`[...document.querySelectorAll('${menu} [data-forget][aria-pressed="true"]')].map((b) => b.dataset.forget).join(',')`);
      await shot('moves-01-open');
      await clickAt(await centre(`${menu} [data-forget="0"]`));
      check((await marked()) === '', 'a click on TACKLE marks nothing');
      const newMove = `${menu} [data-drag-source="move:new"]`;
      await dragBetween(await centre(newMove), await centre(`${menu} [data-forget="1"]`));
      check((await marked()) === '1', `the NEW move dragged onto TAIL WHIP marks it (${await marked()})`);
      check(await page.evaluate(`Boolean(document.querySelector('${menu} [data-forget-confirm]'))`), 'and asks FORGET');
      await shot('moves-02-marked');
      await dragBetween(await centre(newMove), await centre(`${menu} .px-title`));
      check((await marked()) === '', 'let go on no move, nothing is marked');
      await dragBetween(await centre(newMove), await centre(`${menu} [data-forget="2"]`));
      check((await marked()) === '2', 'dragged onto SAND ATTACK, it is marked');
      await clickAt(await centre(`${menu} [data-forget-confirm]`));
      await until(`!document.querySelector('${menu}')`, 'the chooser to close');
      const moves = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash.pokemon.find((each) => each.id === 'eevee-81').pokemon.moves.join(',')`);
      check(/Bite/i.test(moves) && !/Sand Attack/i.test(moves), `FORGET forgot SAND ATTACK for BITE (${moves})`);
      await press('Escape');
      await wait(400);
    }
    if (screens.has('yard')) {
      await page.evaluate(`(() => {
        const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
        save.raidProgress.workshopUpgrades = [...new Set([...(save.raidProgress.workshopUpgrades ?? []), 'secure-locker-1', 'secure-locker-2'])];
        localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
      })()`);
      await page.send('Page.navigate', { url: url.href });
      await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
      await press('Space');
      await until(baseReady, 'the harbour');
      await wait(600);
      await page.evaluate(`void ${BASE}.scene.start('base', { savedGame: ${BASE}.saveManager.load(), placing: { upgradeId: 'secure-locker-2', mode: 'move' } })`);
      await until(`${baseReady} && ${BASE}.placing !== null`, 'the yard, moving the locker');
      await wait(900);
      const index = () => page.evaluate(`${BASE}.placing?.index ?? null`);
      const places = await page.evaluate(`${BASE}.placing.fixture.places.map((p) => ({ x: p.x, y: p.y }))`);
      const onPage = (tile) => page.evaluate(`(() => { const b = ${BASE}; const cam = b.cameras.main; const r = b.game.canvas.getBoundingClientRect();
        const sx = r.width / b.scale.width * cam.zoom, sy = r.height / b.scale.height * cam.zoom;
        return { x: r.left + (${tile.x} * 16 + 8 - cam.worldView.x) * sx, y: r.top + (${tile.y} * 16 + 8 - cam.worldView.y) * sy }; })()`);
      const placed = () => page.evaluate(`JSON.stringify(JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.fixturePlaces ?? {})`);
      const before = await placed();
      const bar = await page.evaluate(`[...document.querySelectorAll('.controls-bar .cb-word')].map((w) => w.textContent).join(' | ')`);
      check(/PLACE \| PLACE/.test(bar) && /PUT IT/.test(bar) && /BACK/.test(bar) && !/LOOK/.test(bar), `the bar offers the places, PUT IT and BACK, not the yard's keys (${bar})`);
      // The bar's PLACE > steps to the next place, off the screen or not, and < PLACE back.
      // A tile by its keycap and word: the two PLACE tiles differ by the way they point.
      const tileCentre = (word, cap) => page.evaluate(`(() => { const tile = [...document.querySelectorAll('.controls-bar .cb-tile')].find((t) => t.querySelector('.cb-word')?.textContent === ${JSON.stringify(word)} && (${JSON.stringify(cap ?? null)} === null || t.querySelector('.cb-cap')?.textContent === ${JSON.stringify(cap ?? '')})); const r = tile?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; })()`);
      await clickAt(await tileCentre('PLACE', '>'));
      await wait(500);
      check((await index()) === 1, `> PLACE on the bar steps to the next place (${await index()})`);
      await clickAt(await tileCentre('PLACE', '<'));
      await wait(600);
      check((await index()) === 0, 'and < PLACE steps back');
      await shot('yard-01-placing');
      await clickAt(await onPage(places[0]));
      check((await index()) === 0, 'a click on the locker chooses nothing');
      // The quay is off the screen: the locker is dragged to the edge, the yard
      // scrolls under it until the quay is in view, and it is let go there.
      const canvas = await page.evaluate(`(() => { const r = ${BASE}.game.canvas.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; })()`);
      const from = await onPage(places[0]);
      await mouse('mouseMoved', { ...from, buttons: 0 });
      await mouse('mousePressed', from);
      const edge = { x: canvas.right - 12, y: from.y };
      for (let i = 1; i <= 8; i += 1) {
        await mouse('mouseMoved', { x: from.x + ((edge.x - from.x) * i) / 8, y: from.y });
        await wait(30);
      }
      let quay = await onPage(places[1]);
      for (let guard = 0; guard < 80 && quay.x > canvas.right - 140; guard += 1) {
        await wait(100);
        quay = await onPage(places[1]);
      }
      await shot('yard-02-scrolled');
      // Out of the edge first, where the yard stops scrolling, then onto the quay where it now is.
      const middle = { x: (canvas.left + canvas.right) / 2, y: (canvas.top + canvas.bottom) / 2 };
      await mouse('mouseMoved', middle);
      await wait(300);
      quay = await onPage(places[1]);
      for (let i = 1; i <= 6; i += 1) {
        await mouse('mouseMoved', { x: middle.x + ((quay.x - middle.x) * i) / 6, y: middle.y + ((quay.y - middle.y) * i) / 6 });
        await wait(30);
      }
      check((await index()) === 1, `held at the edge the yard scrolls, and over ON THE QUAY the locker stands there (${await index()})`);
      await mouse('mouseReleased', quay);
      await wait(700);
      check((await index()) === 1, 'let go there, it is chosen');
      check((await placed()) === before && (await page.evaluate(`${BASE}.placing !== null`)), 'but nothing is put until PUT IT');
      await shot('yard-03-dragged');
      // Let go on no place: back where it was.
      const here = await onPage(places[1]);
      await dragBetween(here, { x: here.x, y: Math.min(canvas.bottom - 200, here.y + 150) });
      check((await index()) === 1, 'let go on no place, it goes back where it was');
      await wait(400);
      await clickAt(await tileCentre('PUT IT'));
      await until(`${BASE}.placing === null`, 'the locker put down');
      check((await placed()) !== before, `PUT IT on the bar put it there (${await placed()})`);
      await wait(800);
      for (let guard = 0; guard < 12; guard += 1) {
        if (!(await page.evaluate(`${BASE}.dialogBox?.visible`))) break;
        await press('Space');
        await wait(300);
      }
    }
    if (screens.has('bill') || screens.has('prizes')) {
      await page.evaluate(`(() => {
        const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
        save.stash.items = { ...save.stash.items, money: 4000 };
        save.raidProgress.gameCorner = { ...(save.raidProgress.gameCorner ?? { day: null, best: {} }), tickets: 900 };
        localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
      })()`);
      await page.send('Page.navigate', { url: url.href });
      await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
      await press('Space');
      await until(baseReady, 'the harbour');
      await wait(600);
    }
    /** Every part of a box that runs past the box's own right edge, by how far. */
    const pastTheEdge = (box) => page.evaluate(`(() => {
      const frame = document.querySelector(${JSON.stringify(box)});
      if (!frame) return ['no ' + ${JSON.stringify(box)}];
      const edge = frame.getBoundingClientRect().right;
      return [...frame.querySelectorAll('*')].filter((n) => n.getClientRects().length && n.getBoundingClientRect().right > edge + 0.5)
        .map((n) => (n.className || n.tagName) + ' +' + Math.round(n.getBoundingClientRect().right - edge) + 'px');
    })()`);
    if (screens.has('bill')) {
      await hubOpen('trader', '.hub-menu [data-buy]')();
      const potion = await page.evaluate(`document.querySelector('.hub-menu [data-buy="potion"]') ? '[data-buy="potion"]' : '[data-buy]'`);
      await page.evaluate(`document.querySelector('.hub-menu ${potion}')?.focus()`);
      await wait(200);
      await press('Enter');
      await until(`Boolean(document.querySelector('.hub-menu [data-buy-confirm]'))`, "Bill's question");
      await wait(400);
      await shot('bill-01-armed');
      // The card beside the shelf, for the one asked about: its window is the frame.
      const card = await page.evaluate(`(() => { const shown = document.querySelector('.hub-menu .shop-card:not([hidden])'); const frame = shown?.closest('.px-window'); if (!frame) return null; frame.dataset.probe = 'card'; return true; })()`);
      const past = card ? await pastTheEdge('.hub-menu [data-probe="card"]') : ['no card on show'];
      check(past.length === 0, `nothing on Bill's armed card runs past its frame (${past.join(', ') || 'none'})`);
      await press('Escape');
      await wait(300);
      await press('Escape');
      await wait(500);
    }
    if (screens.has('prizes')) {
      await page.evaluate(`${BASE}.openGameCorner('prizes')`);
      await until(`Boolean(document.querySelector('[data-prize]'))`, 'the Prize Window');
      await wait(800);
      const tickets = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.gameCorner?.tickets ?? 0`);
      const before = await tickets();
      const prize = await page.evaluate(`(() => { const all = [...document.querySelectorAll('[data-prize]')]; const pick = all.find((b) => b.getAttribute('aria-disabled') !== 'true') ?? all[0]; return pick.dataset.prize; })()`);
      const at = await centre(`[data-prize="${prize}"]`);
      // Two clicks forty milliseconds apart, as a mouse's double-click: wherever BUY lands, the second is not it.
      await clickAt(at);
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 2 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 2 });
      const confirmAt = await centre('[data-prize-confirm]');
      if (confirmAt) {
        await mouse('mouseMoved', { ...confirmAt, buttons: 0 });
        await mouse('mousePressed', confirmAt);
        await mouse('mouseReleased', confirmAt);
      }
      await wait(400);
      await shot('prizes-01-double-click');
      check((await tickets()) === before, `a fast double-click on ${prize}, and a click straight onto BUY, spent nothing (${before} to ${await tickets()})`);
      await press('Escape');
      await wait(400);
      await press('Escape');
      await wait(400);
    }
    // The raid's screens start from a save of their own.
    await page.evaluate('localStorage.clear()');
    await page.send('Page.navigate', { url: url.href });
  }

  if (RAID_SCREENS.some((screen) => screens.has(screen))) {
    await deploy(page, url.href, {
      press,
      click,
      until,
      wait,
      starter: 'Bulbasaur',
      team: ['pikachu:12', 'eevee:11'],
      // The partner hurt (the option reaches the starter only), so a berry and
      // a Potion have somebody to work on and the others are at full health.
      hp: 5,
      // Eight kinds and a disc (the Super Potion, 1x2, is the one the wheel turns): the tiles take two rows, and a disc's card is the
      // longest under them, which is where the squeeze showed (B2, B3).
      stash: ['oran-berry:3', 'potion:3', 'super-potion:1', 'fire-stone:1', 'leftovers:1', 'sitrus-berry:2', 'great-ball:2', 'tm09-bullet-seed:1'],
      pack: ['oran-berry:3', 'potion:3', 'super-potion:1', 'fire-stone:1', 'leftovers:1', 'sitrus-berry:1', 'great-ball:2', 'tm09-bullet-seed:1'],
    });
    await until(sceneIs('world'), 'the world');
    for (let guard = 0; guard < 12; guard += 1) {
      if (!(await page.evaluate(`${world}.dialogBox.visible`))) break;
      await press('Space');
      await wait(250);
    }
    const openBag = async () => {
      await press('KeyB');
      await until(`Boolean(document.querySelector('.bag-menu [data-grid="pack"]'))`, 'the pack');
      await wait(400);
    };
    const closeBag = async () => {
      await press('Escape');
      await until(`!document.querySelector('.bag-menu')`, 'the pack to close');
      await wait(200);
    };

    if (screens.has('pack')) {
      await openBag();
      const grid = '.bag-menu [data-grid="pack"]';
      const layout = () =>
        page.evaluate(`[...document.querySelectorAll('${grid} [data-grid-piece]')].map((b) => b.dataset.gridPiece + '@' + b.style.gridColumn + '/' + b.style.gridRow).sort().join(' | ')`);
      const pieces = await page.evaluate(`[...document.querySelectorAll('${grid} [data-grid-piece]')].map((b) => b.dataset.gridPiece)`);
      check(pieces.length >= 2, `the pack holds ${pieces.length} pieces to move`);
      await shot('pack-01-open');
      // B2: TIDY stands under the squares, not over them.
      const overlap = await page.evaluate(`(() => {
        const tidy = document.querySelector('.bag-menu [data-tidy]')?.getBoundingClientRect();
        const cells = document.querySelector('${grid} .px-grid-cells')?.getBoundingClientRect();
        return tidy && cells ? Math.round(cells.bottom - tidy.top) : null;
      })()`);
      check(overlap !== null && overlap <= 0, `TIDY stands clear of the squares (overlap ${overlap}px)`);
      // B3: with the disc's longer card up, a whole row of tiles stands above the
      // MORE strip, and the strip counts only what is under it.
      // The cursor on the disc, its long card up, and the list wheeled back to the top.
      await page.evaluate(`document.querySelector('.bag-menu [data-item="tm09-bullet-seed"]')?.focus()`);
      await wait(300);
      // The screen keeps the cursor's tile in view, so the list cannot be left
      // scrolled to the top under it; what is checked is the room that made a
      // scroll there cut the row: one whole row and the strip must always fit.
      const room = await page.evaluate(`(() => {
        const pane = document.querySelector('.bag-menu .px-item-tiles');
        const tile = pane.querySelector('.px-item-tile').getBoundingClientRect().height;
        return { pane: pane.clientHeight, needs: Math.ceil(tile + (13 * tile) / 43) };
      })()`);
      check(room.pane >= room.needs, `with the disc's card up the list holds a row and its MORE strip (${room.pane}px of ${room.needs})`);
      const tiles = await page.evaluate(`(() => {
        const pane = document.querySelector('.bag-menu .px-item-tiles');
        const all = [...pane.querySelectorAll('.px-item-tile')];
        const box = pane.getBoundingClientRect();
        const unit = all[0].getBoundingClientRect().height / 43;
        const top = Math.min(...all.map((tile) => tile.getBoundingClientRect().top));
        const row = all.filter((tile) => Math.abs(tile.getBoundingClientRect().top - top) < 1);
        const fold = box.bottom - (pane.dataset.more ? 13 * unit : 0);
        const counts = row.map((tile) => tile.querySelector('.px-item-tile-count')?.getBoundingClientRect().bottom ?? 0);
        return { kinds: all.length, perRow: row.length, more: pane.dataset.more ?? '', cut: counts.filter((bottom) => bottom > fold + 0.5).length };
      })()`);
      await shot('pack-01b-disc-card');
      check(tiles.cut === 0, `the top row's counts all stand above the MORE strip (${tiles.cut} cut)`);
      const hidden = Number(/^(\d+) MORE/.exec(tiles.more)?.[1] ?? 0);
      check(hidden <= tiles.kinds - tiles.perRow, `MORE counts what is under it: "${tiles.more}" of ${tiles.kinds} kinds, ${tiles.perRow} a row`);

      // A click picks nothing up.
      const before = await layout();
      const first = await centre(`${grid} [data-grid-piece="${pieces[0]}"]`);
      await clickAt(first);
      check((await carried()) === 0, 'a click on a piece picks nothing up');
      await clickAt(first);
      check((await layout()) === before, 'two clicks moved nothing');

      // A drag to the last square moves the piece there, and nothing stays carried.
      const lastSquare = await page.evaluate(`(() => { const cells = [...document.querySelectorAll('${grid} .px-grid-cells > i')]; const r = cells[cells.length - 1].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      const free = await page.evaluate(`${world}.bag.layout().cellsUsed < ${world}.bag.layout().cellsTotal`);
      check(free, 'the pack has a free square to drag into');
      const small = pieces.find((piece) => piece.includes('oran-berry')) ?? pieces[0];
      const smallAt = await centre(`${grid} [data-grid-piece="${small}"]`);
      await dragBetween(smallAt, lastSquare);
      const afterDrag = await layout();
      check(afterDrag !== before, `a drag moved ${small}`);
      check((await carried()) === 0, 'after the drag nothing is carried');
      await shot('pack-02-dragged');

      // B1: the click after a drag is not saved up and eaten - so the next drag still takes.
      const other = await centre(`${grid} [data-grid-piece="${pieces.find((piece) => piece !== small)}"]`);
      await clickAt(other);
      check((await carried()) === 0, 'the click after a drag picks nothing up either');
      await dragBetween(await centre(`${grid} [data-grid-piece="${small}"]`), smallAt);
      check((await layout()) !== afterDrag, 'a second drag moves the piece back');
      check((await carried()) === 0, 'and leaves nothing carried');

      // Let go off the pack: put back.
      const away = await centre('.bag-menu .px-title');
      const settled = await layout();
      await dragBetween(await centre(`${grid} [data-grid-piece="${small}"]`), away);
      check((await carried()) === 0, 'a drag let go off the pack leaves nothing carried');
      check((await layout()) === settled, 'and the piece is back where it was');

      // The wheel turns the piece being dragged, a notch a quarter turn (the captain, 29 Nov 2026).
      const ghostSize = () => page.evaluate(`(() => { const r = document.querySelector('${grid} .px-grid-ghost')?.getBoundingClientRect(); return r ? Math.round(r.width) + 'x' + Math.round(r.height) : null; })()`);
      const longOne = await page.evaluate(`[...document.querySelectorAll('${grid} [data-grid-piece]')].find((b) => { const r = b.getBoundingClientRect(); return Math.abs(r.width - r.height) > 4; })?.dataset.gridPiece ?? null`);
      check(longOne !== null, `the pack holds a piece longer one way than the other (${longOne})`);
      if (longOne) {
        const from = await centre(`${grid} [data-grid-piece="${longOne}"]`);
        await mouse('mouseMoved', { ...from, buttons: 0 });
        await mouse('mousePressed', from);
        for (let i = 1; i <= 4; i += 1) {
          await mouse('mouseMoved', { x: from.x + i * 3, y: from.y + i * 3 });
          await wait(30);
        }
        const flat = await ghostSize();
        await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: from.x + 12, y: from.y + 12, deltaX: 0, deltaY: 100, buttons: 1, button: 'left' });
        await wait(250);
        const turned = await ghostSize();
        await shot('pack-02b-wheel-turned');
        check(flat !== null && turned !== null && turned === flat.split('x').reverse().join('x'), `a wheel notch turns the dragged ${longOne} (${flat} to ${turned})`);
        await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: from.x + 12, y: from.y + 12, deltaX: 0, deltaY: -100, buttons: 1, button: 'left' });
        await wait(250);
        check((await ghostSize()) === flat, 'and a notch back turns it back');
        await mouse('mouseReleased', away);
        await wait(300);
        check((await carried()) === 0 && (await layout()) === settled, 'let go off the pack, it is back where it was');
      }

      // A right-click on the pack is the game's, not the browser's.
      const menuStopped = await page.evaluate(`(() => {
        const piece = document.querySelector('${grid} [data-grid-piece]');
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
        piece.dispatchEvent(event);
        return event.defaultPrevented;
      })()`);
      check(menuStopped, 'a right-click on the pack opens no browser menu');

      // The keyboard is as it was: ENTER takes, an arrow carries, ENTER puts down.
      await page.evaluate(`document.querySelector('${grid} [data-grid-piece="${small}"]').focus()`);
      await wait(150);
      const keyBefore = await layout();
      await press('Enter');
      await wait(200);
      check((await carried()) > 0, 'ENTER picks the piece up');
      await press('ArrowLeft');
      await wait(150);
      check((await carried()) > 0, 'an arrow carries it');
      await press('Escape');
      await wait(250);
      check((await carried()) === 0 && (await layout()) === keyBefore, 'ESC puts it back where it was');
      await shot('pack-03-after');
      await closeBag();
    }
    if (screens.has('use')) {
      await openBag();
      const party = (index) => page.evaluate(`${world}.party.pokemon[${index}].currentHp`);
      const count = (itemId) => page.evaluate(`${world}.bag.count(${JSON.stringify(itemId)})`);
      const listOpen = () => page.evaluate(`Boolean(document.querySelector('.bag-menu [data-target], .bag-menu [data-pupil]'))`);
      const ghosts = () => page.evaluate(`document.querySelectorAll('.bag-menu .menu-drag-ghost, .bag-menu .is-drag-source').length`);
      /** Press on a tile, lift it, then carry it to what the opened list draws, and let go. */
      const carry = async (itemId, toSelector, { before } = {}) => {
        const from = await centre(`.bag-menu [data-item="${itemId}"]`);
        await mouse('mouseMoved', { ...from, buttons: 0 });
        await mouse('mousePressed', from);
        await mouse('mouseMoved', { x: from.x - 12, y: from.y });
        await wait(250);
        const to = (await centre(toSelector)) ?? { x: 5, y: 5 };
        for (let i = 1; i <= 8; i += 1) {
          await mouse('mouseMoved', { x: from.x - 12 + ((to.x - from.x + 12) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
          await wait(30);
        }
        const seen = before ? await before() : undefined;
        await mouse('mouseReleased', to);
        await wait(400);
        return seen;
      };

      await clickAt(await centre('.bag-menu [data-item="potion"]'));
      check(!(await listOpen()), 'a click on the Potion opens no list');

      const hurtHp = await party(0);
      const berries = await count('oran-berry');
      const lit = await carry('oran-berry', '.bag-menu [data-target="0"]', {
        before: async () => {
          await shot('use-01-berry-carried');
          return page.evaluate(`[document.querySelector('.bag-menu [data-target="0"]')?.className, document.querySelector('.bag-menu [data-target="1"]')?.className].join(' / ')`);
        },
      });
      check(/is-drag-over.* \/ .*is-drag-refused/.test(lit), `Bulbasaur is lit under the berry and Pikachu, at full health, greyed (${lit})`);
      check((await party(0)) > hurtHp, `the berry dragged onto Bulbasaur healed it (${hurtHp} to ${await party(0)})`);
      check((await count('oran-berry')) === berries - 1, 'and one berry was eaten');
      check(!(await listOpen()) && (await ghosts()) === 0, 'and the pack is back with nothing carried');
      await shot('use-02-berry-eaten');

      // A Potion onto Bulbasaur heals it to full; a second over it is greyed and kept.
      await carry('potion', '.bag-menu [data-target="0"]');
      const bulbasaurFull = await page.evaluate(`${world}.party.pokemon[0].currentHp === ${world}.party.pokemon[0].maxHp`);
      check(bulbasaurFull, 'a Potion dragged onto Bulbasaur healed it to full');
      const potions = await count('potion');
      const greyed = await carry('potion', '.bag-menu [data-target="0"]', {
        before: () => page.evaluate(`document.querySelector('.bag-menu [data-target="0"]')?.className ?? ''`),
      });
      check(/is-drag-refused/.test(greyed), `Bulbasaur at full health is greyed under a Potion (${greyed})`);
      check((await count('potion')) === potions, 'a Potion let go on a Pokémon at full health is kept');
      const said = await page.evaluate(`document.querySelector('.bag-menu .px-status-line')?.textContent ?? ''`);
      check(/won't have any effect/i.test(said), `and the pack says why: "${said}"`);
      await shot('use-03-refused');

      // Let go on nothing: back, unspent.
      await carry('potion', '.bag-menu .px-title');
      check((await count('potion')) === potions && !(await listOpen()) && (await ghosts()) === 0, 'a Potion let go on nothing is put back, the list closed');

      // A disc: onto a Pokémon that cannot read it, refused; onto Bulbasaur, chosen and asked.
      const discs = await count('tm09-bullet-seed');
      await carry('tm09-bullet-seed', '.bag-menu [data-pupil="1"]');
      check(!(await listOpen()) && (await count('tm09-bullet-seed')) === discs, 'the disc let go on Pikachu, who cannot read it, is put back');
      await carry('tm09-bullet-seed', '.bag-menu [data-pupil="0"]');
      const asked = await page.evaluate(`Boolean(document.querySelector('.bag-menu .teach-pupil.is-selected[data-pupil="0"]')) && Boolean(document.querySelector('.bag-menu [data-teach]'))`);
      check(asked, 'the disc let go on Bulbasaur chooses it and asks, with TEACH');
      check((await count('tm09-bullet-seed')) === discs, 'and nothing is read until TEACH');
      await shot('use-04-disc-asks');
      await press('Escape');
      await wait(250);
      await press('Escape');
      await wait(300);

      // The keyboard is as it was: ENTER on a tile opens the list of who it is for.
      await page.evaluate(`document.querySelector('.bag-menu [data-item="potion"]')?.focus()`);
      await wait(150);
      await press('Enter');
      await wait(350);
      check(await listOpen(), 'ENTER on the Potion still opens the list of who it is for');
      await press('Escape');
      await wait(250);
      await closeBag();
    }
    if (screens.has('party')) {
      await press('KeyP');
      await until(`Boolean(document.querySelector('.party-menu [data-member]'))`, 'the party');
      await wait(400);
      const menu = '.party-menu';
      const names = () => page.evaluate(`${world}.party.pokemon.map((p) => p.name).join(',')`);
      const held = (index) => page.evaluate(`${world}.party.pokemon[${index}].heldItemId`);
      const count = (itemId) => page.evaluate(`${world}.bag.count(${JSON.stringify(itemId)})`);
      const carried = () => page.evaluate(`document.querySelectorAll('${menu} .menu-drag-ghost, ${menu} .is-drag-source, ${menu} .is-holding').length`);
      await shot('party-01-open');

      // B6: the keys line is whole.
      const keysCut = await page.evaluate(`(() => { const keys = document.querySelector('${menu} .px-keys'); return keys ? keys.scrollWidth - keys.clientWidth : null; })()`);
      check(keysCut !== null && keysCut <= 1, `the keys line is whole (${keysCut}px over)`);

      const order = await names();
      await clickAt(await centre(`${menu} [data-member="1"]`));
      check((await carried()) === 0 && (await names()) === order, 'a click on a slot picks nothing up');

      await dragBetween(await centre(`${menu} [data-member="1"]`), await centre(`${menu} [data-member="0"]`));
      const swapped = await names();
      check(swapped.split(',')[0] === order.split(',')[1], `a slot dragged onto the lead's swaps them (${order} to ${swapped})`);
      check((await carried()) === 0, 'and nothing is left carried or pink');
      await shot('party-02-swapped');
      await dragBetween(await centre(`${menu} [data-member="1"]`), await centre(`${menu} [data-member="0"]`));
      check((await names()) === order, 'and dragged back, the order is as it was');

      // A drag let go on its own slot, or off the six, is put back.
      await dragBetween(await centre(`${menu} [data-member="2"]`), await centre(`${menu} .px-title`));
      check((await names()) === order && (await carried()) === 0, 'a slot let go off the six is put back');

      // Gear from the strip.
      const leftovers = await count('leftovers');
      await dragBetween(await centre(`${menu} [data-drag-source="gear:leftovers"]`), await centre(`${menu} [data-member="2"]`));
      check((await held(2)) === 'leftovers' && (await count('leftovers')) === leftovers - 1, `Leftovers dragged onto Eevee is held (${await held(2)})`);
      await shot('party-03-given');
      const berries = await count('oran-berry');
      await dragBetween(await centre(`${menu} [data-drag-source="gear:oran-berry"]`), await centre(`${menu} [data-member="2"]`));
      check((await held(2)) === 'oran-berry' && (await count('leftovers')) === leftovers, 'a berry onto Eevee swaps for the Leftovers, which go back in the pack');
      const refusedOver = await (async () => {
        const from = await centre(`${menu} [data-drag-source="gear:oran-berry"]`);
        const to = await centre(`${menu} [data-member="2"]`);
        await mouse('mouseMoved', { ...from, buttons: 0 });
        await mouse('mousePressed', from);
        for (let i = 1; i <= 8; i += 1) {
          await mouse('mouseMoved', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
          await wait(30);
        }
        const classes = await page.evaluate(`document.querySelector('${menu} [data-member="2"]')?.className ?? ''`);
        await mouse('mouseReleased', to);
        await wait(300);
        return classes;
      })();
      check(/is-drag-refused/.test(refusedOver), `a berry over Eevee, who holds one, is greyed (${refusedOver})`);
      check((await count('oran-berry')) === berries - 1, 'and let go there, nothing changes');
      const said = await page.evaluate(`document.querySelector('${menu} .px-status-line')?.textContent ?? ''`);
      check(/already holding/i.test(said), `and the party says why: "${said}"`);
      await shot('party-04-refused');

      // TAKE: Eevee's card on show by the cursor, its TAKE chip dragged back to the strip.
      await page.evaluate(`document.querySelector('${menu} [data-member="2"]')?.focus()`);
      await wait(250);
      await dragBetween(await centre(`${menu} [data-drag-source="held:2"]`), await centre(`${menu} .party-gear`));
      check((await held(2)) === null && (await count('oran-berry')) === berries, 'TAKE dragged to the GEAR strip takes the berry back into the pack');

      // A mouse click on GIVE does nothing; ENTER on it still gives.
      const give = `${menu} [data-shown-by="member-2"] [data-gear-give="leftovers"]`;
      await clickAt(await centre(give));
      check((await held(2)) === null, 'a mouse click on GIVE does nothing');
      await page.evaluate(`document.querySelector(${JSON.stringify(give)})?.focus()`);
      await wait(150);
      await press('Enter');
      await wait(300);
      check((await held(2)) === 'leftovers', 'ENTER on GIVE still gives');

      // The keyboard picks a slot up and ESC puts it back.
      await page.evaluate(`document.querySelector('${menu} [data-member="0"]')?.focus()`);
      await wait(150);
      await press('Enter');
      await wait(250);
      check(await page.evaluate(`Boolean(document.querySelector('${menu} .is-holding'))`), 'ENTER picks a slot up');
      await press('Escape');
      await wait(250);
      check((await carried()) === 0 && (await names()) === order, 'ESC puts it back');
      await press('Escape');
      await wait(300);
    }
    if (screens.has('search')) {
      // A cache with more than one thing in it, searched where the player stands.
      await page.evaluate(`(() => { const w = ${world}; w.beginSearch(w.currentMap.pois.find((p) => p.reward.length > 1 && !p.locked)); })()`);
      await until(`(${world}.searchPanel?.rows ?? []).filter((row) => row.takeable).length >= 2`, 'two pieces to come to light');
      await wait(300);
      const rowOnPage = (which) => page.evaluate(`(() => { const w = ${world}; const panel = w.searchPanel; const row = panel.rows.filter((r) => r.takeable)[${which}]; const box = w.game.canvas.getBoundingClientRect(); const sx = box.width / w.scale.width, sy = box.height / w.scale.height; return row ? { x: box.left + (panel.shown.x + 13) * sx, y: box.top + (row.y + 8) * sy, itemId: row.itemId, index: row.index } : null; })()`);
      const packTile = await centre('.controls-bar [data-key="KeyB"]');
      check(packTile !== null, 'the controls bar offers PACK while searching');
      // The last piece found, which here is the one-square stone: the pack is
      // nearly full, and a parts crate dropped on PACK is refused for room.
      const found = await page.evaluate(`${world}.searchPanel.rows.filter((r) => r.takeable).length`);
      const piece = await rowOnPage(found - 1);
      const held = () => page.evaluate(`${world}.bag.count(${JSON.stringify(piece.itemId)})`);
      const before = await held();
      await clickAt(piece);
      check((await held()) === before, `a click on ${piece.itemId}'s row takes nothing`);
      // Let go on the world: it stays in the cache.
      await dragBetween(piece, { x: piece.x - 300, y: piece.y - 150 });
      check((await held()) === before, 'dragged and let go on the world, it stays in the cache');
      // Onto PACK: lit while carried, and packed.
      await mouse('mouseMoved', { ...piece, buttons: 0 });
      await mouse('mousePressed', piece);
      for (let i = 1; i <= 8; i += 1) {
        await mouse('mouseMoved', { x: piece.x + ((packTile.x - piece.x) * i) / 8, y: piece.y + ((packTile.y - piece.y) * i) / 8 });
        await wait(30);
      }
      const lit = await page.evaluate(`document.querySelector('.controls-bar [data-key="KeyB"]')?.className ?? ''`);
      await shot('search-01-carried');
      await mouse('mouseReleased', packTile);
      await wait(400);
      check(/is-drag-over/.test(lit), `PACK is lit under the piece (${lit})`);
      check((await held()) === before + 1, `dropped on PACK, ${piece.itemId} is packed (${before} to ${await held()})`);
      check(!(await page.evaluate(`Boolean(document.querySelector('.search-drag-ghost'))`)), 'and nothing is left carried');
      await shot('search-02-packed');
    }
  }
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(`\n${faults.length} failed:\n${faults.map((fault) => `  - ${fault}`).join('\n')}`);
  process.exit(1);
}
console.log('\nall passed');
