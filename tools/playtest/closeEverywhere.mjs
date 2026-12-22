// Closes the game at every box, film, card and ribbon of a mission, opens it
// again, and asks two things of what is come back to: that everything said
// after the closing is still said, and that the save ends where it would have.
//
//   node tools/playtest/closeEverywhere.mjs <test-mode build url> <out dir> [--missions=1,2,..]
//        [--segments=new,raid,home,away] [--lose[=fight]] [--jobs=3] [--minutes=14] [--seed=7] [--level=60]
//        [--only=<words>] [--trace] [--shots] [--keep]
//
// Each mission is played once with nothing closed - the raid from its landing by
// the compass to the mission's thing and out (`raid`), the homecoming until
// nobody has anything left to say (`home`), and back over the fence into the
// next raid (`away`); `new` is a new game from the title to its first landing -
// and at each thing said the browser's storage is kept as a tab closed there
// would leave it, the raid written down as a page asks on its way out
// (`run/raidResume.ts`). Then every one of those is come back to by CONTINUE, in
// a browser of its own, and played on the same way to the end of its segment.
// Closings with one storage between them are one coming back.
//
// A FAIL is something said after the closing that is never said again, or a save
// that ends otherwise: each names the storage it was closed with, which
// `comeBack.mjs` takes as it is. What the closing itself was on counts as read;
// one never said again is listed under it, not failed. Fights are left to
// `raidResume.mjs`: only the first and last words of one are kept.
//
// --lose      the raid lost with the mission's thing in the pack, the clock run out on it, and
//             the homecoming after it. --lose=fight is beaten in the raid's first fight instead,
//             for a mission that has one.
// --only=T    comes back only to the closings whose words hold T.
// --trace     says everything met on every coming back.
// --shots     pictures everything said on every coming back, at 1280x720 (a pixels build).
// --keep      writes down every storage come back to, not only a finding's.
// --jobs=N    that many browsers side by side: 1 on a shared PC, 3 on GitHub's
//             machine (`filmOnline.mjs`), which is where this belongs.
// --minutes=N starts no more comings back after that long, and says what is left.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, deploy, goOver, atTheEdge, openHallPanel, sceneIs, walkIntoBase } from './deploy.mjs';
import { followTheWay } from './followTheWay.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!base || !out) {
  throw new Error('usage: closeEverywhere.mjs <test-mode build url> <out dir> [--missions=1,2] [--segments=new,raid,home,away] [--lose[=fight]] [--jobs=3] [--minutes=14] [--seed=7] [--level=60] [--only=words] [--trace] [--shots] [--keep]');
}
const MISSIONS = (option('missions') ?? MISSION_LADDER.map((_, index) => index + 1).join(',')).split(',').map(Number);
const SEGMENTS = (option('segments') ?? 'raid,home,away').split(',');
const JOBS = Number(option('jobs') ?? '1');
const BY = Date.now() + Number(option('minutes') ?? '14') * 60_000;
const LOSE = args.includes('--lose') ? 'clock' : option('lose');
const KEEP = args.includes('--keep');
const LEVEL = Number(option('level') ?? (LOSE === 'fight' ? '8' : '60'));
const SEED = Number(option('seed') ?? '7');
const ONLY = option('only')?.toLowerCase();
const TRACE = args.includes('--trace');
const SHOTS = args.includes('--shots');
const FRAME_MS = 50;
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const RAID_PULSE_KEY = 'escape-from-pallet-town.raid-pulse';
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', SHOTS ? 'pixels' : '1');
url.searchParams.set('films', '');

/**
 * In the page: steps the game a frame at a time and keeps everything said as it
 * comes up, with the storage a tab closed on it would leave; and walks a raid.
 */
const KIT = `(() => {
  const game = ${GAME};
  const scene = (key) => game.scene.getScene(key);
  const active = () => game.scene.getScenes(true).map((each) => each.scene.key);
  const tidy = (text) => String(text ?? '').replace(/\\s+/g, ' ').trim();
  const steps = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const kit = window.closing = { met: [], last: {}, walk: null };
  /** The storage as a tab closed now leaves it: the raid written down, and its pulse gone with the page. */
  kit.storage = () => {
    document.dispatchEvent(new Event('freeze'));
    const kept = Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]));
    delete kept['${RAID_PULSE_KEY}'];
    return kept;
  };
  const saying = (keys) => {
    const said = {};
    if (keys.includes('film')) said.film = scene('film').showing?.film ?? 'a film';
    if (keys.includes('ride-home')) said.ride = 'the ride home';
    if (keys.includes('arenaIntro')) said.film = 'the arena trailer';
    if (keys.includes('extraction')) said.card = tidy(scene('extraction').report?.headline);
    else if (document.querySelector('[data-loss-stage]')) said.card = 'the raid lost';
    for (const key of ['hub', 'boutique', 'team', 'things', 'starter', 'party', 'bag']) if (keys.includes(key)) said.screen = key;
    if (keys.includes('battle')) {
      const box = scene('battle').dialog;
      if (box?.visible && box.isCurrentMessageComplete) said.fight = tidy(box.shownText);
      return said;
    }
    const b = keys.includes('world') ? scene('world') : keys.includes('base') ? scene('base') : null;
    if (!b) return said;
    if (b.dialogBox?.visible && b.dialogBox.isCurrentMessageComplete) said.box = tidy(b.dialogBox.shownText);
    const asked = b.trainerPrompt ?? b.boxQuestion?.prompt ?? b.knockPrompt?.prompt;
    if (asked) said.asked = tidy(asked.question.join(' '));
    if (b === scene('world')) {
      const call = b.oakCall?.describe();
      if (call?.says) said.oak = tidy(call.says);
      if (b.planetLaunch?.playing) said.scene = 'TEAM PLANET go up';
    } else {
      if (b.missionStamp?.says) said.ribbon = tidy(b.missionStamp.says);
      if (b.tale?.teller?.line) said.tale = tidy(b.tale.teller.line);
      if (b.cloudLook) said.scene = 'the look at the cloud';
      if (b.cheer) said.cheer = 'the yard cheers';
      if (b.namePrompt) said.asked = 'YOUR NAME?';
      if (b.brocksShow) said.show = 'the parts go in';
    }
    return said;
  };
  kit.note = () => {
    const keys = active();
    const said = saying(keys);
    for (const kind of Object.keys(said)) {
      if (kit.last[kind] === said[kind]) continue;
      kit.met.push({ kind, words: said[kind], at: Math.round(kit.clock), store: kind === 'fight' || kind === 'tale' ? null : kit.storage() });
    }
    // A fight's own words are kept only as its first and its last.
    kit.last = said;
    return Object.keys(said).length;
  };
  kit.clock = 0;
  kit.step = (ms, frame = ${FRAME_MS}) => {
    for (let gone = 0; gone < ms; gone += frame) { game.stepFrames(1, frame); kit.clock += frame; kit.note(); }
    return true;
  };
  kit.take = () => kit.met.splice(0);
  /** Everything the driver chooses by, in one look. */
  kit.look = () => {
    const keys = active();
    const at = { keys, card: Boolean(document.querySelector('[data-continue], [data-loss-stage]')), name: Boolean(document.querySelector('[data-name-away]')) };
    if (keys.includes('film') || keys.includes('ride-home') || keys.includes('arenaIntro')) return { ...at, scene: 'watch' };
    if (keys.includes('extraction')) return { ...at, scene: 'card' };
    if (keys.includes('battle')) {
      const said = scene('battle').describeForTest();
      return { ...at, scene: 'battle', typing: said.message ? !said.message.complete : false, mode: said.mode, commands: said.commands ?? [], cursor: said.cursor ?? 0, fightBox: said.message, wild: said.trainer === null };
    }
    if (['hub', 'boutique', 'team', 'things', 'party', 'bag'].some((key) => keys.includes(key))) return { ...at, scene: 'screen' };
    if (keys.includes('world')) {
      const w = scene('world');
      if (!w.runSession || !w.currentTile) return { ...at, scene: 'wait' };
      const said = w.describeForTest();
      return { ...at, scene: 'world', arrival: Boolean(w.arrival), busy: said.busy, box: said.dialogue, choice: said.choice, search: Boolean(said.search), tile: said.tile, way: said.raid?.way ?? null, mission: said.raid?.mission ?? null, left: said.raid?.remainingMs, exits: said.raid?.exits, found: said.raid?.found, map: said.map };
    }
    if (keys.includes('base')) {
      const b = scene('base');
      if (!b.ready || b.leaving) return { ...at, scene: 'wait' };
      const said = b.describeForTest(), e = b.escort;
      const phase = b.walkingWithOak?.() ? 'with-oak' : b.followingIn ? 'after-her' : b.joysBagWaits ? 'up-to-her-counter' : b.brocksShowWaits ? 'up-to-his-bench' : null;
      const busy = Boolean(b.cheer || (e && !b.walkingWithOak?.()) || b.toJoysDoor || b.rivalAtTheRail || b.hallWalk || b.upTheHall || b.missionStamp || b.cloudLook || b.homecomingHeld || b.escortDue || b.oakGoesToHisShore || b.atJoysCounter || b.brocksShow || b.targetTile || said.busy);
      return { ...at, scene: 'base', busy, phase, why: said.busy, box: said.dialogue, choice: said.choice, room: said.room, tile: said.tile, facing: said.facing, mark: b.yardWayMark ? { x: b.yardWayMark.spot.x, y: b.yardWayMark.spot.y, face: b.yardWayMark.face } : null, oakWaits: Boolean(b.oakAtTheHouseDoor), choosing: Boolean(b.choosing), telescope: b.telescope?.isOpen === true, edge: Boolean(b.edge), jump: Boolean(b.jump) };
    }
    return { ...at, scene: keys.includes('title') ? 'title' : 'wait', offers: scene('title')?.choice ?? null };
  };
  /**
   * The way from the tile being stepped onto to \`to\`, round the tall grass while
   * there is another way: a direction, 'there', or 'face:<direction>' beside a
   * goal nobody can stand on. Worked out once and kept until something is in it.
   */
  kit.wanted = (to) => {
    const w = scene('world'), at = w.targetTile ?? w.currentTile, key = (x, y) => y * 4096 + x;
    const shut = (x, y) => w.collisionData[y]?.[x] !== false || w.isBlocked({ x, y });
    const here = kit.walk?.to === to.x + ',' + to.y && kit.walk.map === w.currentMap.id ? kit.walk : null;
    const blocked = here ? here.blocked : shut(to.x, to.y) && !(at.x === to.x && at.y === to.y);
    if (!blocked && at.x === to.x && at.y === to.y) return 'there';
    if (blocked) for (const name of Object.keys(steps)) if (at.x + steps[name][0] === to.x && at.y + steps[name][1] === to.y) return 'face:' + name;
    const next = here?.ways.get(key(at.x, at.y));
    if (next && !shut(at.x + steps[next][0], at.y + steps[next][1])) return next;
    if (next && blocked && at.x + steps[next][0] === to.x && at.y + steps[next][1] === to.y) return 'face:' + next;
    const ways = new Map(), best = new Map([[key(to.x, to.y), 0]]), done = new Set(), rings = [[[to.x, to.y]]];
    for (let cost = 0; cost < rings.length; cost += 1) for (const [x, y] of rings[cost] ?? []) {
      const id = key(x, y);
      if (done.has(id)) continue;
      done.add(id);
      const price = w.currentMap.tallGrass?.[y]?.[x] ? 14 : 1;
      for (const name of Object.keys(steps)) {
        const fx = x - steps[name][0], fy = y - steps[name][1], from = key(fx, fy);
        if (fx < 0 || fy < 0 || done.has(from) || (shut(fx, fy) && !(fx === at.x && fy === at.y))) continue;
        if (cost + price >= (best.get(from) ?? Infinity)) continue;
        best.set(from, cost + price); ways.set(from, name); (rings[cost + price] ??= []).push([fx, fy]);
      }
    }
    kit.walk = { to: to.x + ',' + to.y, map: w.currentMap.id, ways, blocked };
    return ways.get(key(at.x, at.y)) ?? null;
  };
  /** Steps the raid with \`held\` down until another key is wanted, or something stops the walk. */
  kit.stride = (to, held) => {
    for (let guard = 0; guard < 200; guard += 1) {
      const w = scene('world');
      if (!active().includes('world') || active().length > 1 || w.arrival || w.cutscene || w.dialogBox.visible || w.trainerPrompt || w.search || w.isWarping || w.pendingTrainerBattle || w.pendingWildBattle || w.pendingHubTransition) return { stopped: true };
      const want = kit.wanted(to);
      if (want !== held) return { want };
      kit.step(${FRAME_MS});
    }
    return { want: held, stuck: true };
  };
})()`;

/**
 * What is the player's and has to be there at the end, out of a save: not the
 * clocks, the dice, the ground walked, how hurt anybody is, the keys pressed so
 * far, how much of Oak's tale a longer walk had room for or which of his first
 * words he has still to say, which he says the next time.
 */
const VOLATILE = /(^|\.)raid(Memory|Progress\.raidMemory|Progress\.surveyed|Progress\.trodden|Progress\.arenaTaleTold|Progress\.keysLearned|Progress\.firstWordsHeard)\b|leftMs$|(^|\.)(savedAt|playTime\w*|playedMs|lastPlayed\w*|updatedAt|createdAt|startedAt|at|seed|nextSeed|raidSeed|id|currentHp|xp|experience|level|moves|pp|pendingMoves|primaryStatus|raidId|elapsedMs|durationMs|hash|checksum|friendship|steps\w*|pokemonIds)$/;
function flat(value, path = '', into = {}) {
  if (Array.isArray(value)) {
    // Lists of ids are sets: what is in one matters, and not when it went in.
    if (value.every((each) => typeof each !== 'object' || each === null)) into[path] = JSON.stringify([...value].sort());
    else {
      const named = value.every((each) => each && typeof each === 'object' && typeof each.id === 'string' && !/[0-9a-f]{8}-/.test(each.id));
      value.forEach((each, index) => flat(each, `${path}[${named ? each.id : index}]`, into));
    }
  } else if (value && typeof value === 'object') {
    for (const [key, each] of Object.entries(value)) flat(each, path ? `${path}.${key}` : key, into);
  } else into[path] = JSON.stringify(value);
  return into;
}
function saveDiffers(wanted, got) {
  const [a, b] = [wanted, got].map((storage) => flat(JSON.parse(storage[SAVE_KEY] ?? '{}')));
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((path) => !VOLATILE.test(path) && a[path] !== b[path])
    .map((path) => `${path}: ${String(a[path]).slice(0, 160)} -> ${String(b[path]).slice(0, 160)}`);
}
/** One storage as another's equal: the save and the raid left in it, without the clocks. */
const sameStorage = (storage) =>
  JSON.stringify(
    Object.entries(storage)
      .filter(([key]) => !/pulse|flight|recorder|count|session|visit|stats|log/i.test(key))
      .sort(([one], [other]) => (one < other ? -1 : 1))
      .map(([key, value]) => {
        try {
          return [key, Object.entries(flat(JSON.parse(value))).filter(([path]) => !/(savedAt|playTime|playedMs|updatedAt|elapsedMs|Ms|clock|seed|tick)$/i.test(path))];
        } catch {
          return [key, value];
        }
      }),
  );
/** Words as they compare: a number in them is only what the clock or the dice made it, and a ribbon come back to says where as well. */
const alike = ({ kind, words }) => `${kind}:${(kind === 'ribbon' ? words.split(', ').slice(0, 2).join(', ') : words).replace(/\d+/g, '#')}`;

class Player {
  constructor(name, browser, page) {
    Object.assign(this, { name, browser, page, met: [], held: null });
  }
  static async open(name) {
    const browser = await launchBrowser({ window: SHOTS ? { width: 1280, height: 720 } : { width: 640, height: 400 } });
    const page = await browser.openPage('about:blank');
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `{ const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { real(into); if (into instanceof Uint32Array && into.length === 1) into[0] = ${SEED}; return into; };
        let dice = ${SEED}; Math.random = () => { dice = (dice + 0x6d2b79f5) | 0; let t = Math.imul(dice ^ (dice >>> 15), 1 | dice); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }`,
    });
    return new Player(name, browser, page);
  }
  async wait(ms, frame = FRAME_MS) {
    await this.page.evaluate(`closing.step(${ms}, ${frame})`);
    await this.take();
  }
  async take() {
    for (const each of await this.page.evaluate('closing.take()')) {
      // Of a fight, the first words and the last.
      if (each.kind === 'fight' && this.met.at(-1)?.kind === 'fight' && this.met.at(-2)?.kind === 'fight') this.met.pop();
      this.met.push(each);
      if (SHOTS && this.name.startsWith('mission-') && !UNOWED.has(each.kind)) await this.page.screenshot(join(out, `${this.name}-${String(this.met.length).padStart(2, '0')}-${each.kind}.png`));
      if (this.tracing && (each.kind !== 'fight' || this.met.at(-2)?.kind !== 'fight')) console.log(`    ${this.name} | ${each.kind}: ${each.words}`);
    }
  }
  async hold(direction) {
    if (this.held === direction) return;
    if (this.held) await this.page.keyUp(KEY[this.held]);
    this.held = direction;
    if (direction) await this.page.keyDown(KEY[direction]);
  }
  async press(code) {
    await this.hold(null);
    await this.page.keyDown(code);
    await this.wait(FRAME_MS * 2);
    await this.page.keyUp(code);
    await this.wait(FRAME_MS);
  }
  /**
   * The title with this storage and no other, and its first choice pressed. A page still in a raid writes it down as it
   * goes, and that can land on top of what the next page was given: asked at the title, and given again if it has.
   */
  async comeBack(storage, tries = 0) {
    this.held = null;
    this.doomed = false;
    await this.page.send('Page.navigate', { url: 'about:blank' });
    const { identifier } = await this.page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `if (location.protocol.startsWith('http')) { localStorage.clear(); for (const [key, value] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(key, value); }`,
    });
    await this.page.send('Page.navigate', { url: url.href });
    await this.page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
    await this.page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    const given = Object.fromEntries(Object.entries(storage).filter(([key]) => key.startsWith(SAVE_KEY)));
    const over = await this.page.evaluate(`(() => { const given = ${JSON.stringify(given)}; return [...new Set([...Object.keys(given), ...Object.keys(localStorage).filter((key) => key.startsWith(${JSON.stringify(SAVE_KEY)}))])].filter((key) => localStorage.getItem(key) !== (given[key] ?? null)); })()`);
    if (over.length > 0) {
      console.log(`     (the page before ${this.name} wrote over ${over.join(', ')}: given again)`);
      if (tries >= 3) throw new Error('the page before kept writing over the storage');
      return this.comeBack(storage, tries + 1);
    }
    await this.page.evaluate(`${GAME}.pauseLoop(); ${KIT}; true`);
    await this.wait(800, 100);
    for (let tries = 0; tries < 40 && (await this.page.evaluate(sceneIs('title'))); tries += 1) {
      await this.press('Space');
      await this.wait(500, 100);
    }
  }
  /** One press of a fight: what it is the first of is thrown a ball that holds, if `catches`, and anybody else falls to one hit. */
  async fight(now) {
    if (now.typing) return this.wait(200, 100);
    if (now.mode === 'main') {
      const ball = this.catches && now.wild ? now.commands.findIndex((command) => command.startsWith('BALL')) : -1;
      if (ball >= 0 && now.cursor !== ball) return this.press(ball % 2 !== now.cursor % 2 ? 'ArrowRight' : 'ArrowDown');
      if (LOSE === 'fight') await this.page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); b.state = { ...b.state, player: { ...b.state.player, currentHp: Math.min(1, b.state.player.currentHp) }, enemy: { ...b.state.enemy, currentHp: b.state.enemy.pokemon.maxHp } }; return true; })()`);
      else if (ball < 0) await this.page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); if (b.state?.enemy?.currentHp > 1) b.state = { ...b.state, enemy: { ...b.state.enemy, currentHp: 1 } }; return true; })()`);
      return this.press('Space');
    }
    if (now.mode === 'balls') {
      this.catches = false;
      // Rolled low for the press that throws it alone: Phaser names the text it draws off the same dice.
      await this.page.evaluate(`(window.closing.dice = Math.random, Math.random = () => 0, true)`);
      await this.press('Space');
      await this.page.evaluate(`(Math.random = window.closing.dice, true)`);
      return this.wait(300, 100);
    }
    if (/nickname/i.test(now.fightBox?.text ?? '') && now.commands.length > 0 && now.cursor !== now.commands.length - 1) return this.press('ArrowDown');
    await this.press('Space');
    return this.wait(100, 100);
  }
  storage() {
    return this.page.evaluate('closing.storage()');
  }
  /** Plays on by one set of habits until `done(look)` says this stretch is over. */
  async playTo(done, habits = {}) {
    let quiet = 0;
    let acted = 0;
    let lastTile = '';
    let still = 0;
    const been = { out: false, house: false, workshop: false };
    for (let guard = 0; guard < 6000; guard += 1) {
      const now = await this.page.evaluate('closing.look()');
      const where = `${now.scene}:${now.room ?? now.map ?? ''}:${now.tile?.x},${now.tile?.y}:${now.box?.text ?? ''}`;
      still = where === lastTile ? still + 1 : 0;
      lastTile = where;
      if (still > 900) throw new Error(`nothing moves: ${JSON.stringify(now).slice(0, 700)}`);
      if (now.scene !== 'base' || now.busy || now.box || now.choice || now.phase) quiet = 0;
      if (done(now, quiet)) {
        await this.hold(null);
        return now;
      }
      if (now.scene === 'watch') {
        // Watched a moment and then gone past, as somebody who has seen it does; one that cannot be is watched.
        await this.wait(400, 100);
        await this.press('Escape');
        continue;
      }
      if (now.name) {
        await this.page.evaluate(`document.querySelector('[data-name-away]').click()`);
        await this.wait(300);
        continue;
      }
      if (now.scene === 'card') {
        await this.wait(600, 100);
        if (now.card) await this.press('Enter');
        continue;
      }
      if (now.scene === 'title') {
        await this.press('Space');
        await this.wait(300, 100);
        continue;
      }
      if (now.scene === 'screen') {
        await this.wait(400);
        await this.press('Escape');
        await this.wait(300);
        continue;
      }
      if (now.scene === 'battle') {
        await this.fight(now);
        continue;
      }
      if (now.scene === 'wait' || now.arrival) {
        await this.wait(200);
        continue;
      }
      if (now.box) {
        if (now.box.complete) await this.press('Space');
        await this.wait(100);
        continue;
      }
      if (now.choice) {
        // A catch goes without a name; anything else asked is said yes to, the first answer there is.
        const answer = /nickname/i.test(now.choice.question) ? now.choice.options.length - 1 : 0;
        const keys = answer === 0 ? ['ArrowUp', 'ArrowLeft'] : ['ArrowDown', 'ArrowRight'];
        for (let tries = 0; tries < 6 && (await this.page.evaluate('closing.look().choice?.selected ?? null')) !== answer; tries += 1) await this.press(keys[tries % 2]);
        await this.wait(200);
        await this.press('Space');
        await this.wait(200);
        continue;
      }
      if (now.scene === 'world') {
        if (now.search) {
          await this.press('Space');
          await this.wait(200);
          continue;
        }
        if (now.busy) {
          await this.hold(null);
          await this.wait(100);
          continue;
        }
        if (LOSE === 'clock' && now.way?.out) {
          // The thing in the pack, and the clock all but run out.
          if (!this.doomed) await this.page.evaluate(`(() => { const run = ${GAME}.scene.getScene('world').runSession.manager; run.elapsedMsValue = Math.max(run.elapsedMsValue, run.durationMs - 3000); return true; })()`);
          this.doomed = true;
          await this.hold(null);
          await this.wait(200);
          continue;
        }
        const goal = now.way?.toward ?? now.mission?.tile ?? now.exits?.find((each) => each.open)?.tile;
        if (!goal) {
          await this.wait(200);
          continue;
        }
        const next = await this.page.evaluate(`closing.stride(${JSON.stringify(goal)}, ${JSON.stringify(this.held)})`);
        await this.take();
        if (next.stopped) {
          await this.hold(null);
          await this.wait(FRAME_MS);
        } else if (next.want === 'there' || next.want?.startsWith('face:')) {
          await this.hold(null);
          await this.wait(250);
          if (next.want !== 'there') await this.press(KEY[next.want.slice(5)]);
          await this.press('Space');
          await this.wait(400);
          acted += 1;
          if (acted > 60) throw new Error(`nothing comes of it at ${JSON.stringify(goal)}: ${JSON.stringify(now).slice(0, 700)}`);
        } else if (next.want === null) {
          await this.hold(null);
          await this.wait(500);
          await this.page.evaluate('(closing.walk = null, true)');
          still += 20;
        } else await this.hold(next.want);
        continue;
      }
      // The harbour.
      if (now.telescope) {
        await this.wait(1500);
        await this.press('Escape');
        await this.wait(400);
        continue;
      }
      if (now.choosing && !now.busy) {
        // Up the runner to the ball in front of them, and SPACE.
        await this.press(now.tile.y > 53 ? 'ArrowUp' : 'Space');
        await this.wait(300);
        continue;
      }
      if (now.phase && now.mark) {
        const walked = await followTheWay(this.page, {
          base: (expression) => this.page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`),
          advance: () => this.wait(FRAME_MS),
        });
        if (walked.ended === 'stuck') still += 100;
        await this.wait(200);
        continue;
      }
      if (now.busy) {
        await this.wait(200);
        continue;
      }
      if (habits.jumps && quiet >= 1500) {
        await habits.jumps();
        quiet = 0;
        continue;
      }
      // Sent in at the house's door: in, a look round, and out again.
      if (now.oakWaits && now.room === null && !been.house && quiet >= 1000) {
        been.house = true;
        await this.press('ArrowUp');
        await this.wait(1500);
        quiet = 0;
        continue;
      }
      // Nobody has anything more to say in here: out by its door.
      if (now.room && now.room !== 'raid-arena' && quiet >= 2000) {
        await this.page.keyDown('ArrowDown');
        for (let tries = 0; tries < 60 && (await this.page.evaluate(`closing.look().room`)) === now.room; tries += 1) {
          if (await this.page.evaluate('Boolean(closing.look().box)')) break;
          await this.wait(150);
        }
        await this.page.keyUp('ArrowDown');
        quiet = 0;
        await this.wait(600);
        continue;
      }
      await this.wait(200);
      quiet += 200;
    }
    throw new Error('it never ended');
  }
  /** Back over the fence, reading whatever is said on the way. */
  async overTheFence() {
    const press = (code) => this.press(code);
    const wait = (ms) => this.wait(ms);
    const until = async (expression, what = expression) => {
      for (let guard = 0; guard < 500; guard += 1) {
        if (await this.page.evaluate(expression)) return;
        await this.wait(100);
      }
      throw new Error(`never saw ${what}`);
    };
    if (!(await this.page.evaluate(`closing.look().room === 'raid-arena'`))) await walkIntoBase(this.page, 'raid-arena', { press, until, wait, hallOnly: true });
    if (!(await this.page.evaluate(atTheEdge))) await openHallPanel(this.page, 'rim', { press, until, wait });
    await goOver(this.page, { press, until, wait });
    await this.wait(500);
  }
  async play(segment) {
    if (segment === 'raid') return this.playTo((now) => now.scene === 'base' && !now.leaving);
    if (segment === 'home') return this.playTo((now, quiet) => quiet >= 4000 && (now.room === null || now.room === 'raid-arena'));
    const landed = (now) => now.scene === 'world' && !now.arrival;
    return this.playTo(landed, { jumps: () => this.overTheFence() });
  }
}

const findings = [];
/** Not asked after: a fight's words are its own, and Oak's tale goes on from where it was, as far as the walk is long. */
const UNOWED = new Set(['fight', 'tale']);
const said = (each) => `${each.kind}: ${each.words}`.slice(0, 110);

/** One mission's storage at its landing, as `deploy` seeds it. */
async function landing(player, mission) {
  await player.page.send('Page.navigate', { url: url.href });
  await player.page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
  await player.page.evaluate('localStorage.clear()');
  await player.page.send('Page.navigate', { url: url.href });
  const frames = (ms) => player.page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS})`);
  const press = async (code) => {
    await player.page.keyDown(code);
    await frames(100);
    await player.page.keyUp(code);
    await frames(FRAME_MS);
  };
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 600; guard += 1) {
      if (await player.page.evaluate(expression)) return;
      await frames(100);
    }
    throw new Error(`never saw ${what}`);
  };
  await deploy(player.page, url.href, { press, until, wait: frames, click: async () => {}, paused: true, starter: 'Charmander', missions: mission - 1, raids: mission - 1, level: LEVEL, moves: LOSE === 'fight' ? ['Scratch', 'Ember'] : ['Slash', 'Flamethrower', 'Scratch', 'Ember'], owned: mission > 1 ? [16] : [] });
  await player.page.evaluate(`${KIT}; true`);
}

async function playMission(players, mission) {
  const [first] = players;
  const label = `mission ${mission}`;
  const began = Date.now();
  const points = [];
  const ends = {};
  first.name = `${label} played through`;
  first.tracing = true;
  first.catches = mission === 1;
  first.doomed = false;
  console.log(`=== ${label}: ${MISSION_LADDER[mission - 1]} ===`);
  try {
    const fresh = SEGMENTS.includes('new') && mission === 1;
    if (!fresh) await landing(first, mission);
    for (const segment of ['new', 'raid', 'home', 'away']) {
      if (segment === 'new' && !fresh) continue;
      first.met = [];
      console.log(`  -- ${segment} --`);
      if (segment === 'new') await first.comeBack({});
      const from = await first.page.evaluate('closing.clock');
      await first.play(segment);
      console.log(`     ${segment} took ${Math.round(((await first.page.evaluate('closing.clock')) - from) / 1000)}s of the game`);
      const end = await first.storage();
      ends[segment] = { met: first.met, storage: end };
      if (SEGMENTS.includes(segment)) first.met.forEach((each, index) => each.store && points.push({ ...each, segment, index }));
      if (!SEGMENTS.slice(SEGMENTS.indexOf(segment) + 1).length && SEGMENTS.includes(segment)) break;
    }
  } catch (error) {
    findings.push(`${label}: could not be played through: ${error.message}`);
    console.log(`FAIL ${label} could not be played through: ${error.message}`);
    await first.page.screenshot(join(out, `mission-${mission}-stuck.png`)).catch(() => {});
  }
  first.tracing = TRACE;
  // One coming back for each storage there is, at the first thing said with it.
  const seen = new Map();
  const backs = [];
  for (const point of points) {
    const key = `${point.segment}|${sameStorage(point.store)}`;
    if (seen.has(key)) seen.get(key).with.push(point);
    else {
      const each = { ...point, with: [] };
      seen.set(key, each);
      backs.push(each);
    }
  }
  const wanted = backs.filter((each) => !ONLY || [each, ...each.with].some((one) => said(one).toLowerCase().includes(ONLY)));
  console.log(`  ${points.length} closings, ${wanted.length} storages to come back to; played through in ${Math.round((Date.now() - began) / 1000)}s`);
  let left = 0;
  const next = wanted.values();
  await Promise.all(
    players.map(async (player) => {
      for (const point of next) {
        if (Date.now() > BY) {
          left += 1;
          continue;
        }
        const name = `mission-${mission}-${point.segment}-${String(point.index).padStart(2, '0')}`;
        const whole = ends[point.segment];
        const from = Date.now();
        const lines = [];
        try {
          player.name = name;
          player.met = [];
          player.tracing = TRACE;
          player.catches = mission === 1;
          await player.comeBack(point.store);
          await player.play(point.segment);
          const end = await player.storage();
          const met = player.met.map(alike);
          const owed = whole.met.slice(point.index + 1).filter((each) => !UNOWED.has(each.kind) && !met.includes(alike(each)));
          for (const each of owed) lines.push(`never said again: ${said(each)}`);
          for (const each of saveDiffers(whole.storage, end)) lines.push(`the save: ${each}`);
          const before = whole.met.map(alike);
          const strange = player.met.filter((each) => !UNOWED.has(each.kind) && !before.includes(alike(each)));
          console.log(`${lines.length === 0 ? 'ok  ' : 'FAIL'} ${name}, closed on ${said(point)}${point.with.length ? ` (and ${point.with.length} more with that storage)` : ''} [${Math.round((Date.now() - from) / 1000)}s]`);
          for (const line of lines) console.log(`       ${line}`);
          if (!met.includes(alike(point))) console.log(`       (what it was closed on is not said again)`);
          for (const each of strange) console.log(`       (only on coming back: ${said(each)})`);
        } catch (error) {
          lines.push(`could not be played on: ${error.message.slice(0, 600)}`);
          console.log(`FAIL ${name}, closed on ${said(point)}: ${lines[0]}`);
          await player.page.screenshot(join(out, `${name}-stuck.png`)).catch(() => {});
        }
        if (KEEP || lines.length > 0) writeFileSync(join(out, `${name}.storage.json`), JSON.stringify(point.store));
        if (lines.length > 0) {
          findings.push(`${name}, closed on ${said(point)}\n    ${lines.join('\n    ')}`);
        }
      }
    }),
  );
  if (left > 0) {
    findings.push(`${label}: ${left} closings were not come back to in the time there was`);
  }
}

const players = [];
try {
  for (let index = 0; index < JOBS; index += 1) players.push(await Player.open(`player ${index + 1}`));
  for (const mission of MISSIONS) await playMission(players, mission);
} finally {
  await Promise.all(players.map((player) => player.browser.close()));
}
console.log(`\n=== ${findings.length} found ===\n${findings.join('\n')}`);
writeFileSync(join(out, 'findings.txt'), findings.join('\n'));
if (findings.length > 0) process.exitCode = 1;
