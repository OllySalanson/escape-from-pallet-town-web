// Two players in one raid room, for the drivers that check what a room shares
// (`friendRaid.mjs` walks and leaves, `friendHunter.mjs` is hunted): two tabs
// of one browser on the local stand-in (`?harbour=local`), so not one message
// reaches the live project.
//
// OLLY starts a game, makes a room in Oak's Lab and drops into the raid. AMY is
// the second tab and types OLLY's code: she is told the room is on OLLY's map
// and that he is already there, walks to the Raid Arena and drops in. Each tab
// is named by the driver, as the local stand-in names a tab (`raidName()`):
// NEW GAME asks no name (`TitleScene.startGame`), and CONTINUE's YOUR NAME? is
// put off with LATER, since the room goes by the tab's name either way.
// Both tabs share one browser's storage and so one save. Two players are two
// devices; here the second tab steps round the first's raid-in-flight mark
// (`run/raidInFlight.ts`) so it may deploy at all, which is the one thing these
// drivers do that no player ever could.
import { sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs, takePokemon, walkIntoBase, openFriendRoom, jumpIn } from './deploy.mjs';

export const page = (base) => `${base}${base.includes('?') ? '&' : '?'}testmode=pixels&harbour=local`;
export const WORLD = `${GAME}.scene.getScene('world')`;
/** What the two friends wear on the raid: both, since the two tabs share one save. */
export const FRIEND_LOOK = { head: 'hiker-hat', top: 'plain-tee', legs: 'plain-trousers', body: 'hiker-gear' };
export const raid = `(() => { const w = ${WORLD}; const live = w && w.sys.isActive();
  return { live: !!live, map: live ? w.currentMap.id : null, tile: live ? w.currentTile : null,
    seen: live ? w.friendFiguresShown : [], chip: live ? (w.friendChip() ?? []).join(' / ') : null,
    dialog: live ? w.dialogBox.visible : false, battle: ${sceneIs('battle')} }; })()`;

/**
 * Reads past every line the raid opens on, so the player can walk. A fight is
 * not read past: Space there chooses FIGHT and then a move, so a driver that
 * meant to flee (`friendHunter.mjs`) would win the fight instead.
 */
export async function readOnRaid(tab, press) {
  for (let guard = 0; guard < 20; guard += 1) {
    const now = await tab.evaluate(raid);
    if (now.battle || (now.live && !now.dialog)) return;
    await press(tab, 'Space');
  }
}

/**
 * Puts OLLY and AMY in one room's raid, each seeing the other, and hands back
 * the two tabs and the way to drive them.
 */
export async function twoInARoom(browser, url, out) {
  // A tab behind another is slowed to a frame a second, so the one being
  // played is brought to the front first; the other, behind it, still hears.
  let front = null;
  const bring = async (tab) => {
    if (front !== tab) {
      await tab.send('Page.bringToFront');
      front = tab;
    }
  };
  const press = async (tab, code) => {
    await bring(tab);
    await tab.tap(code);
    await sleep(220);
  };
  const click = async (tab, label) => {
    await bring(tab);
    await tab.waitFor(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().includes(${JSON.stringify(label)}) && b.getAttribute('aria-disabled') !== 'true'); if (!b) return false; b.click(); return true; })()`,
      { what: `a "${label}" button` },
    );
    await sleep(300);
  };
  // As long as `waitFor` waits (`EPTW_WAIT_MS`): a loaded machine pauses a browser ten seconds at a time.
  const until = async (tab, what, test, timeoutMs = Number(process.env.EPTW_WAIT_MS) || 10_000) => {
    const started = Date.now();
    for (;;) {
      const now = await tab.evaluate(raid);
      if (now.live && test(now)) return now;
      if (Date.now() - started > timeoutMs) throw new Error(`${what}: ${JSON.stringify(now)}`);
      await sleep(200);
    }
  };
  const readOn = (tab) => readOnRaid(tab, press);
  const prepareAndDropIn = async (tab) => {
    // Out of the room's screen, back onto the hall's floor where the marshal
    // asked, and on to the bench.
    await press(tab, 'Escape');
    await press(tab, 'Escape');
    await tab.waitFor(sceneIs('base'), { what: 'the hall' });
    await walkIntoBase(tab, 'raid-arena');
    // The first Pokemon the vault offers, then on through the steps.
    await bring(tab);
    await tab.waitFor(takePokemon(), { what: 'a Pokémon to take' });
    await sleep(300);
    await jumpIn(tab, { until: (expression, what) => tab.waitFor(expression, { what }) });
    await tab.waitFor(sceneIs('world'), { what: 'the raid' });
    await readOn(tab);
  };
  const keyboardType = async (tab, text) => {
    for (const character of text) {
      const description = { code: `Key${character}`, key: character, text: character, windowsVirtualKeyCode: character.charCodeAt(0) };
      await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', ...description });
      await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', ...description });
      await sleep(40);
    }
  };

  // OLLY: a new game, under his name.
  const olly = await browser.openPage(page(url), { init: nameTab('OLLY') });
  await olly.waitFor(sceneIs('title'));
  await press(olly, 'Space');
  await olly.waitFor(sceneIs('base'), { what: 'NEW GAME, straight into the harbour' });
  await olly.waitFor(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`,
  );
  await olly.waitFor(sceneIs('base'));
  await olly.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  // Dressed from THE HARBOUR BOUTIQUE, so each sees the other in it (\`look/\`).
  await olly.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.look = ${JSON.stringify(FRIEND_LOOK)}; save.raidProgress.wardrobe = ['hiker-hat', 'hiker-gear']; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);

  // Into Oak's Lab, and a room on the one map a new save can drop into.
  await bring(olly);
  await walkIntoBase(olly, 'raid-arena', { hallOnly: true, press: (code) => press(olly, code) });
  await openFriendRoom(olly, { press: (code) => press(olly, code) });
  await olly.screenshot(`${out}/1-olly-make-a-room.png`);
  await bring(olly);
  await olly.waitFor(`(() => { const b = document.querySelector('[data-room-map]'); if (!b) return false; b.click(); return true; })()`, { what: 'a map to make a room on' });
  const code = await olly.waitFor(`document.querySelector('[data-room-code]')?.textContent.trim() || null`, { what: 'the room code' });
  console.log(`OLLY made room ${code}`);
  await sleep(300);
  await olly.screenshot(`${out}/2-olly-room-code.png`);
  await prepareAndDropIn(olly);
  const ollyStart = await until(olly, 'OLLY in the raid', (s) => s.chip.split(' / ')[0] === `ROOM ${code}`);
  console.log(`OLLY is raiding ${ollyStart.map} at ${JSON.stringify(ollyStart.tile)}, chip "${ollyStart.chip}"`);

  // AMY: the second tab, on the same save, under the name the test gives her.
  const amy = await browser.openPage(page(url), { init: nameTab('AMY') });
  await amy.waitFor(sceneIs('title'));
  await continueGame(amy, press);
  // Two devices would have two saves; this is one browser's (see the header).
  await amy.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); delete save.raidInFlight; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await bring(amy);
  await walkIntoBase(amy, 'raid-arena', { hallOnly: true, press: (code) => press(amy, code) });
  await openFriendRoom(amy, { press: (code) => press(amy, code) });
  await bring(amy);
  await amy.evaluate(`document.querySelector('[data-room-form] .px-field').focus()`);
  await keyboardType(amy, code.toLowerCase());
  await click(amy, 'Join');
  const told = await amy.waitFor(`document.querySelector('[data-room-friend]')?.textContent.includes('OLLY') && document.querySelector('[data-room-friend]').textContent`, { what: 'AMY told OLLY is in the room' });
  console.log(`AMY joined ${code}: "${told}"`);
  await amy.screenshot(`${out}/3-amy-joined.png`);
  await prepareAndDropIn(amy);

  // Each sees the other, by name.
  const amySees = await until(amy, 'AMY seeing OLLY', (s) => s.seen.some((f) => f.name === 'OLLY'));
  console.log(`AMY sees ${JSON.stringify(amySees.seen)}, chip "${amySees.chip}"`);
  await bring(olly);
  const ollySees = await until(olly, 'OLLY seeing AMY', (s) => s.seen.some((f) => f.name === 'AMY'));
  console.log(`OLLY sees ${JSON.stringify(ollySees.seen)}, chip "${ollySees.chip}"`);

  return { olly, amy, code, bring, press, click, until, readOn, forget: () => { front = null; } };
}

/** A tab's name on the local stand-in (`harbour.ts` `LOCAL_NAME_KEY`), set before the page runs. */
export const nameTab = (name) => `sessionStorage.setItem('eptw-harbour-local-name', ${JSON.stringify(name)});`;

/**
 * CONTINUE on the title, into the harbour. A save with no name yet is asked
 * YOUR NAME? on the way (`TitleScene.askName`), and LATER goes on without one.
 */
export async function continueGame(tab, press) {
  // A press the title was not yet listening for is lost, so it is pressed again
  // for as long as the title is all there is - never under the name screen.
  for (let guard = 0; guard < 40 && !(await tab.evaluate(sceneIs('base'))); guard += 1) {
    const now = await tab.evaluate(`(() => { const later = document.querySelector('[data-name-away]'); later?.click();
      const title = ${GAME}.scene.getScene('title'); return { later: !!later, title: !!title?.sys.isActive() && !title.naming && !title.hasStarted }; })()`);
    if (!now.later && now.title) await press(tab, 'Space');
    await sleep(500);
  }
  await tab.waitFor(sceneIs('base'), { what: 'CONTINUE, into the harbour' });
}

/**
 * Runs from whatever fight a tab is in - RUN from a wild one, FLEE from the
 * hunter - and reads on until the world is back. A driver walking a map with
 * tall grass on it meets fights it did not come for.
 */
export async function leaveFight(tab, press) {
  const battle = `(() => { const b = ${GAME}.scene.getScene('battle'); if (!b || !b.sys.isActive()) return null;
    return { mode: b.mode, commands: b.commandTexts.map((t, i) => (i === b.selectedCommand ? '>' : '') + t.text) }; })()`;
  const seen = new Set();
  for (let guard = 0; guard < 200; guard += 1) {
    if (await tab.evaluate(`${WORLD}.sys.isActive()`)) return;
    const b = await tab.evaluate(battle);
    if (b && b.mode === 'main') {
      const selected = b.commands.find((command) => command.startsWith('>')) ?? '';
      if (!selected.includes('RUN') && !selected.includes('FLEE')) {
        const key = seen.has(selected) ? 'ArrowDown' : 'ArrowRight';
        seen.add(selected);
        await press(tab, key);
        continue;
      }
    }
    await press(tab, 'Space');
  }
}

/**
 * The first key of the shortest walk to a tile, `here` once on it, null if
 * nothing reaches it. It asks the world what blocks a step (`isBlocked`: the
 * collision, and whoever stands about - townsfolk, a trainer, the hunter), so a
 * walk goes round somebody standing in a lane rather than pressing into them
 * for good, as a walk over the collision alone did in Mill Square.
 */
export const stepToward = (goal) => `(() => { const w = ${WORLD}; if (!w.sys.isActive()) return 'away'; const c = w.collisionData, s = w.currentTile, g = ${JSON.stringify(goal)};
  if (s.x === g.x && s.y === g.y) return 'here'; const W = c[0].length, H = c.length, id = (x, y) => y * W + x;
  const prev = new Map([[id(s.x, s.y), null]]); const q = [[s.x, s.y]]; let found = null;
  while (q.length) { const [x, y] = q.shift(); if (x === g.x && y === g.y) { found = [x, y]; break; }
    for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || c[ny][nx] || w.isBlocked({ x: nx, y: ny })) continue; prev.set(id(nx, ny), [x, y, k]); q.push([nx, ny]); } }
  if (!found) return null; let cur = found, key = null; for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return key; })()`;
