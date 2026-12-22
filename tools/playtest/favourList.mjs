// The favours list (`src/game/hub/favourList.ts`), played the way a player
// meets it: a new save's yard does not name the key and nobody asks a favour
// of it; home from its first raid with JOY'S MEDICINE BAG in hand the yard
// names [O] FAVOURS until it has been used, O opens every favour on one quiet
// screen over a harbour that stands still, the arrows read it, and O or ESC
// puts it away. Photographs it for that save, for one with every mission home
// and Koga beaten, whom the yard's own two askers want a word with, and for
// one with favours in every state, and fails loudly when a beat is not what it
// promises.
//
//   node tools/playtest/favourList.mjs <url> <out dir> [--window=1200x768] [--port=N]
//
// `--port` drives a browser already running on that CDP port (`attachBrowser`).
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [width, height] = (option('window') ?? '1200x768').split('x').map(Number);
mkdirSync(out, { recursive: true });

const page_url = `${url}?testmode=pixels`;
/** How long a cold page or one step may take on a loaded machine, whose watchdog can pause a browser ten seconds at a time. */
const SLOW_MS = 60_000;
const base = `${GAME}.scene.getScene('base')`;
const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
const page = await browser.openPage(page_url);
try {
  const press = async (code, wait = 300) => {
    await page.tap(code);
    await sleep(wait);
  };
  const listUp = () => page.evaluate(`Boolean(document.querySelector('.favour-menu'))`);
  const listText = () => page.evaluate(`(document.querySelector('.favour-menu')?.innerText ?? '').replace(/\\s+/g, ' ').trim()`);
  const hint = () => page.evaluate(`${base}.momentLine ?? ''`);
  const expect = (ok, what) => {
    if (!ok) throw new Error(what);
    console.log(`ok: ${what}`);
  };
  const reopen = async () => {
    await page.send('Page.navigate', { url: page_url });
    await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
    await press('Space');
    await page.waitFor(sceneIs('base'), { timeoutMs: SLOW_MS });
    await sleep(1500);
  };

  // A new game.
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: page_url });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await page.waitFor(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`,
  );
  await page.waitFor(sceneIs('base'), { timeoutMs: SLOW_MS });
  await sleep(1500);
  /** Every row of the list: the heading it stands under, what it says, its pin and the squares drawn for its thing. */
  const rows = () =>
    page.evaluate(`(() => { const words = (node) => (node?.textContent ?? '').replace(/\\s+/g, ' ').trim(); const out = []; let under = null;
      for (const node of document.querySelectorAll('.favour-menu .px-subheading, .favour-menu [data-shows]')) {
        if (node.matches('.px-subheading')) { under = words(node).toUpperCase(); continue; }
        out.push({ under, id: node.dataset.shows, said: words(node), where: words(node.querySelector('.px-where')), squares: node.querySelectorAll('.px-footprint i').length });
      } return out; })()`);
  const pane = () => page.evaluate(`[...document.querySelectorAll('.favour-menu [data-shown-by]')].find((p) => !p.hidden)?.innerText.replace(/\\s+/g, ' ').trim() ?? ''`);
  /** Steps about until the yard's own line is up, clear of the partner at heel, whose name is the line while it is faced. */
  const stepAbout = async () => {
    for (const step of ['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight']) {
      if ((await hint()).includes('[O] FAVOURS')) return;
      await press(step, 400);
    }
  };

  // A new save's yard teaches walking and nothing else until its first raid
  // is behind it (`yardKeyHintLine`, `isFirstRaid`), and nobody asks a favour
  // of it either (`errandOpen`).
  expect(!(await hint()).includes('[O] FAVOURS'), `a new save's yard does not name the key yet: "${await hint()}"`);
  await press('KeyO', 800);
  expect(/Nobody has a favour to ask yet/i.test(await listText()), `and nobody has a favour to ask of it: ${(await listText()).slice(0, 120)}`);
  await press('KeyO', 600);

  // Home from its first raid without her bag: the first mission is in hand.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
    p.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } };
    p.firstContractExtracted = true;
    p.errands = [{ id: 'medicine-bag', status: 'started', found: 0, lossesHeard: 0 }];
    // Opening the list is what teaches the key, and the check before this one opened it.
    p.keysLearned = (p.keysLearned ?? []).filter((key) => key !== 'favours');
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await reopen();
  await stepAbout();
  expect((await hint()).includes('[O] FAVOURS'), `home from its first raid, the yard names the key: "${await hint()}"`);
  await press('KeyO', 800);
  expect(await listUp(), 'O opens the favours list');
  const first = await rows();
  expect(first.length === 1 && first[0].under === 'IN HAND' && /MEDICINE BAG/i.test(first[0].said), `one thing is in hand, and nobody asks for more: ${JSON.stringify(first)}`);
  expect(first[0].where === 'MILLBROOK' && first[0].squares === 2, `it says where the bag lies and the squares it takes: ${first[0].where}, ${first[0].squares} squares`);
  await page.screenshot(`${out}/1-first-mission.png`);
  await press('KeyO', 600);
  expect(!(await listUp()), 'O puts it away');
  await stepAbout();
  expect(!(await hint()).includes('[O] FAVOURS'), `and the yard stops naming the key once it has been used: "${await hint()}"`);

  // Every mission home, the cloud gone and Koga beaten: the favours left are
  // the yard's own two, whose things lie behind his doors (`errandOpen`).
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
    p.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    p.standingContractsBanked = 1;
    p.defeatedBosses = [...(p.defeatedBosses ?? []), 'vale-gym-koga'];
    p.cloudEarned = ${MISSION_LADDER.length}; p.cloudLifted = ${MISSION_LADDER.length};
    p.errands = ${JSON.stringify(MISSION_LADDER)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }));
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await reopen();
  await press('KeyO', 800);
  const asked = (await rows()).filter((row) => row.under === 'SOMEBODY WANTS A WORD');
  expect(asked.length === 2 && /CAPTAIN/i.test(asked[0].said) && /WARDEN/i.test(asked[1].said), `it says who wants a word: ${asked.map((row) => row.said).join(' / ')}`);
  expect(asked.every((row) => row.where.length > 0), `and where each of them stands: ${asked.map((row) => row.where).join(' / ')}`);
  expect(!/GOLD TEETH|SHIP.S LOG/i.test(await listText()), 'it never names a favour nobody has asked yet');
  await page.screenshot(`${out}/2-wants-a-word.png`);
  await press('ArrowDown');
  expect(/WARDEN wants a word/i.test(await pane()), `the arrows read it: ${await pane()}`);
  await page.screenshot(`${out}/2-wants-a-word-down.png`);
  await press('KeyO', 600);

  // A save with a favour in every state.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.errands = [
      ...save.raidProgress.errands.filter((each) => !['oaks-parcel', 'medicine-bag'].includes(each.id)),
      { id: 'oaks-parcel', status: 'started', found: 0, lossesHeard: 0 },
      { id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 1 },
      { id: 'ships-log', status: 'started', found: 0, lossesHeard: 0 },
    ];
    save.stash.items['medicine-bag'] = 1;
    save.stash.items['tm39-rock-tomb'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await reopen();
  await press('KeyO', 800);
  const full = await rows();
  const headings = await page.evaluate(`[...document.querySelectorAll('.favour-menu .px-subheading')].map((h) => h.innerText.trim().toUpperCase())`);
  expect(
    // Nobody asks a new favour while one is in hand (`mayAskAFavour`): one at a time.
    JSON.stringify(headings) === JSON.stringify(['TO HAND OVER', 'IN HAND', 'DONE']),
    `the groups come in order, and nobody asks while a favour is in hand: ${headings.join(', ')}`,
  );
  const parcel = full.find((row) => row.id === 'favour-oaks-parcel');
  expect(parcel?.where === 'HIGH MOOR' && parcel.squares > 0, `a mission in hand says where it lies and its squares: ${JSON.stringify(parcel)}`);
  const bag = full.find((row) => row.id === 'favour-medicine-bag');
  expect(bag?.under === 'TO HAND OVER' && /POK.MON CENTER/i.test(bag.where), `a thing home says where to take it: ${JSON.stringify(bag)}`);
  expect(/^Take it to .*JOY.* Reward: /i.test(await pane()), `and the pane says to whom, and what it pays: ${await pane()}`);
  await page.screenshot(`${out}/3-every-state.png`);
  // Down from the bag to the first favour in hand: the list stands in columns.
  await press('ArrowDown');
  expect(/^“.+” Reward: .+\.$/.test(await pane()), `the pane says the whole of the row the cursor is on, in the giver's own words: ${await pane()}`);
  await page.screenshot(`${out}/4-in-hand-detail.png`);
  await press('Escape', 600);
  expect(!(await listUp()) && (await page.evaluate(sceneIs('base'))), 'ESC puts it away, back in the yard');
} finally {
  await page.close();
  await browser.close();
}
