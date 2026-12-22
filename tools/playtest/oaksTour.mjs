// Oak's tour after each of the first two missions (`src/game/base/oakEscort.ts`),
// played from the result screen of a raid that brought the mission's thing
// home: out at THE RAID ARENA's door, Oak's one line, and he walks the player
// to the keeper who wanted the thing, the piece of the harbour waking, and on.
//
// Oak walks the player (the captain, 12 Dec 2026: "I think Oak should just
// walk you. You shouldn't have control over the keys"): on every walk of his -
// to a keeper, a door, Joy's door, up the hall - the driver mashes the arrows
// against the walk, and fails any step that was not the next tile of the way
// he is walking them. His tale of THE RAID ARENA, said over his head as they
// go (`base/arenaTale.ts`), is printed line by line, pictured once a walk, and
// fails if a line is said twice or out of order.
//
// --mission=1: home with Joy's MEDICINE BAG. The player walks down to Joy on
// the road, Oak leading a step ahead; she sees her bag, her square wakes, and she leads them in
// through her door, Oak waiting outside it. At her counter the bag is handed
// over and set down beside her, the team goes on her machine for the jingle,
// and she gives them the Leftovers. Out of her door, Oak says who wants a word,
// and they walk on to the POLICEMAN at the next cloud's edge, who says what he
// wants, and MISSION 2's ribbon is stamped on the screen. "To the rail!": they
// walk back to THE RAID ARENA's door with Oak, the floor arrow on its doorstep,
// in together, and up the runner behind him to his place at the rail, where
// the jump is theirs (the captain's homecoming, 10 Dec 2026). Oak is checked
// leading all the way: never more than two steps ahead of them while he walks.
//
// --mission=2: home with THE BOLTHOLE's key. The player walks to the POLICEMAN
// with Oak, who takes it, and the house wakes; then to its door, where the
// key turns and the door goes up, and Oak sends them in. In they go - the
// partner jumps up onto its cushion and rests there - and out again: Oak waited by the door,
// says the harbour is theirs, and goes to stand at his lab's cloud with the
// view going with him, his parcel over his head, and back to them once the
// cloud's edge has stirred there. Walked up to there, he says his parcel, and
// MISSION 3's ribbon is stamped.
//
// --mission=3 and --mission=4: from the third mission on, his short walk. Home
// with OAK'S PARCEL, Oak at the rail says "Come on, this way!", and out they go to
// his lab's cloud, where he takes it and the lab wakes; then on to BROCK, who
// says what he wants, MISSION 4's ribbon comes down, and Oak goes home to his
// lab. Home with BROCK'S CRATE, the same to Brock, who leads them into his
// workshop: up to his bench, the parts of his next build hop from his crate
// into its chalked bay, his screen opens on it and is closed, and out of his
// door Oak walks them on to the ANGLER, having come back to the rail from his
// lab to meet them. From the fourth to the thirteenth nobody is walked any more:
// they wait at the rail (22 Dec 2026), and `wayHome.mjs` plays that, so here
// those are only for a build from before it, with --before. --mission=14 has nobody to walk on to: it is
// the harbour's ending, every mission's thing up over the player's head and
// fireworks over the harbour, then Oak says it was the last of the cloud, and
// walks them to THE RAID ARENA and up its hall to the telescope, which swings
// to the first gym by itself (`src/game/base/firstGym.ts`).
//
// --own-way, from --mission=3 on: ESC on the walk out. Oak lets them go and
// goes home, and the piece wakes as they stand there, watched from where they
// are, with the thing still theirs to hand over; the next keeper is at the
// next cloud's edge (with --mission=3, the lab and BROCK). With --mission=14 they then hand the
// SUN HAT over to the COURSE KEEPER themselves, and the ending plays there,
// Oak on the radio. Fails if Oak does not go: he once stood against them until
// they moved (22 Dec 2026).
//
// --reload, from --mission=3 on: out in the yard with Oak on the short walk,
// the page is reloaded and CONTINUE pressed, as a save taken mid-walk is come
// back to. Oak is right beside the player, says his line again and walks them
// on, ESC still theirs (Olly, 22 Dec 2026: "oak can go beside the player on
// continue"; after mission 9 the READER once stood at the cloud's edge with no
// mark, and Oak's walk was gone).
//
// --names plays it over the local harbour stand-in (`?harbour=local`), which
// gives test mode a names service, as a plain build has: a save with no name is
// asked YOUR NAME? each time a raid comes home (`BaseScene.askTheNameOnceHome`).
// The name screen is pictured, put among the lines where it came, and put off
// with LATER, which sends nothing; --name=ASH gives it a name instead, kept on
// the stand-in only. It must come once the hall has finished with the player,
// with Oak's first line straight after it.
//
// --live plays the same homecoming at real speed on a plain build (`npx vite
// build`, no test mode), nothing paused or stepped, as firstRaid.mjs --live
// does. A plain build is the live project and asks a nameless save its name,
// so the name checks are made as under --names, and the screen is only ever
// put off with LATER: --name is refused, because a name given there stands the
// driven player in everybody's harbour.
//
// --tab=<id> (with --port) plays the tour in a tab another driver left in the
// hall with the mission's thing home, rather than on a raid of its own:
// keyRaid.mjs --carry-on --stay prints its tab, so the second homecoming is
// seen with the save the first two raids made, team and all, rather than a
// written one with a team of one.
//
// Every line said is printed, a picture is taken of each, and eight of them
// are laid side by side as a strip. Fails on any line out of order.
//
//   node tools/playtest/oaksTour.mjs <test-mode build url> <out dir> --mission=1..14 [--told=N] [--own-way | --reload] [--names | --name=ASH] [--live] [--port=N [--tab=ID]] [--phone=portrait [--dpr=1] | --window=WxH] [--before]
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, reattachPage } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, deploy, sceneIs, walkIntoBase } from './deploy.mjs';
import { BESIDE_THE_KEEPER, followTheWay } from './followTheWay.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

/** Oak's tale, read off its source (`src/game/base/arenaTale.ts`): the lines in the order he tells them. */
const ARENA_TALE = (() => {
  const source = readFileSync(new URL('../../src/game/base/arenaTale.ts', import.meta.url), 'utf8');
  const list = source.slice(source.indexOf('export const ARENA_TALE'), source.indexOf('];', source.indexOf('export const ARENA_TALE')));
  return [...list.matchAll(/^\s*(['"])(.*)\1,$/gm)].map((match) => match[2]);
})();

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const port = option('port');
const tab = option('tab');
if (tab && !port) throw new Error('--tab carries on in a tab of the browser on --port, so it wants --port=N');
const mission = Number(option('mission') ?? '1');
// A build from before the tour went on: photograph what it does, and check nothing.
const before = args.includes('--before');
const ownWay = args.includes('--own-way');
// His four goodbyes, one further on at every mission from the third (`OAK_GOODBYES`).
const oakIsOff = [
  /^OAK: "I'm off back to my lab\. Well done!"$/,
  /^OAK: "I'm off! I left the kettle on\."$/,
  /^OAK: "I'm off for a sit down\. Keep it up!"$/,
  /^OAK: "I'm off to feed my POKéMON\. Good work!"$/,
][Math.max(0, mission - 3) % 4];
const reloadMidWalk = args.includes('--reload');
// --name=ASH answers the name screen with a name rather than LATER (the local stand-in's, never sent anywhere).
const typedName = option('name');
const live = args.includes('--live');
if (live && typedName !== undefined) throw new Error('--name is never given on the live project (--live): it would stand the driven player in everybody\'s harbour');
const names = args.includes('--names') || typedName !== undefined || live;
// --told=N: the save has heard N lines of Oak's tale, as the missions before
// this one's walks told it (a mission 1 tour hears four): the tale goes on from there.
const toldBefore = Number(option('told') ?? '0');
const LADDER = MISSION_LADDER;
// From the fourth mission to the last but one nobody is walked: whoever it is waits at the rail (`src/game/base/railMeeting.ts`).
if (!before && mission > 3 && mission < LADDER.length) {
  throw new Error(`mission ${mission} is met at the rail: wayHome.mjs --missions=${mission} --to-the-edge plays it, and --before here plays the walk of a build from before 22 Dec 2026`);
}
if (!base || !outDir || !(mission >= 1 && mission <= LADDER.length) || ((ownWay || reloadMidWalk) && mission < 3) || (ownWay && reloadMidWalk)) {
  throw new Error('usage: oaksTour.mjs <test-mode build url> <out dir> --mission=1..14 [--told=N] [--own-way | --reload] [--names | --name=ASH] [--live] [--port=N] [--phone=portrait [--dpr=1]]');
}
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
if (!live) url.searchParams.set('testmode', 'pixels');
if (names && !live) url.searchParams.set('harbour', 'local');
// --phone plays it in a phone's shoes (`phone.mjs`), still by keys, each picture taken in touch play with the pad up.
// --dpr=1 draws the same CSS layout at a seventh of the pixels, for a loaded machine.
const phone = option('phone') && DEVICES[option('phone')] ? { ...DEVICES[option('phone')], ...(option('dpr') ? { deviceScaleFactor: Number(option('dpr')) } : {}) } : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
// --window=1280x720 plays it in a window of that size rather than the drivers' usual one.
const windowSize = option('window')?.split('x').map(Number);
const viewport = phone ? { width: phone.width, height: phone.height } : windowSize ? { width: windowSize[0], height: windowSize[1] } : PIXEL_WINDOW;
const browser = port ? attachBrowser(Number(port), { window: viewport }) : await launchBrowser({ window: viewport });
const WORLD = `${GAME}.scene.getScene('world')`;
const BASE = `${GAME}.scene.getScene('base')`;
const page = tab ? await reattachPage(Number(port), tab, { window: viewport }) : await browser.openPage('about:blank');
if (phone) await emulateDevice(page, phone);
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
const strip = [];
/** Every time the player was stopped short on the way to the floor arrow, and every arrow shown under a thought bubble. */
const stops = [];
const arrowsHidden = [];
/**
 * Oak leading them, a frame at a time (the captain's homecoming, 10 Dec 2026:
 * "Oak should lead you", a step ahead): how far he is from where they stand or
 * are stepping to while he walks, and whether he is nearer where they are going
 * than they are - their spot, which his lead is measured against
 * (`ScriptedWalker.leads`). Null when nobody is being led.
 */
const LEAD_REACH = 2;
const led = [];
const LEADING = `(() => { const b = ${BASE}; const e = b.escort;
  const walking = e && e.phase === 'walking' && !e.reached && e.spot && e.oak && !e.oak.gone ? e : null;
  const oak = walking ? walking.oak : b.hallWalk && !b.hallWalk.oak.gone ? b.hallWalk.oak : null;
  if (!oak || !oak.leads?.()) return null;
  const me = b.targetTile ?? b.currentTile; const him = oak.toward ?? oak.tile; const goal = oak.leads().to;
  const apart = (a, c) => Math.abs(a.x - c.x) + Math.abs(a.y - c.y);
  return { walking: !oak.standing, apart: apart(him, me), ahead: apart(him, goal) < apart(me, goal), him, me, goal, hall: !walking }; })()`;
let leadPictured = false;
/** Takes the lead's picture: set once the tour can take pictures. */
let pictureTheLead = async () => {};
const sampleLead = async () => {
  const seen = await page.evaluate(LEADING);
  if (seen) led.push(seen);
  // Once a tour, mid-walk with Oak a step ahead of them: the lead, pictured.
  if (seen && !seen.hall && seen.walking && seen.ahead && seen.apart === LEAD_REACH && !leadPictured) {
    leadPictured = true;
    await pictureTheLead();
  }
};
/**
 * A frame of a walk Oak is walking them on, with a key held against it: where
 * they stand and the next tile of the way before the frame, and after it. Any
 * step that was not onto that next tile was steered, and is kept.
 */
const steered = [];
const walkedFrames = { count: 0 };
const taleHeard = [];
const WALKED = `(() => { const b = ${BASE}; const e = b.onOaksWalk?.(); const trail = e?.trail ?? b.upTheHall?.trail ?? b.toJoysDoor?.trail ?? null;
  const oak = e?.oak && !e.oak.gone && e.oak.standing ? { ...e.oak.tile } : null;
  if (!trail) return null; return { room: b.place.room?.room?.id ?? null, tile: { ...b.currentTile }, to: b.targetTile ? { ...b.targetTile } : null, next: trail[0] ? { ...trail[0] } : null, oak, tale: b.tale?.teller?.line ?? null }; })()`;
const AGAINST = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'];
let mashes = 0;
/** A frame of the game, with the key down: set once the tour can step frames. */
let stepAFrame = async () => {};
const mashAWalkFrame = async () => {
  const was = await page.evaluate(WALKED);
  if (!was) return null;
  // Held only while there is walk left: once the trail is walked, a key is theirs again.
  const key = was.next || was.to ? AGAINST[mashes % AGAINST.length] : null;
  mashes += 1;
  if (key) await page.keyDown(key);
  await stepAFrame();
  if (key) await page.keyUp(key);
  const now = await page.evaluate(WALKED);
  if (key) walkedFrames.count += 1;
  const moved = (now?.to ?? now?.tile) ?? null;
  const allowed = [was.to ?? was.tile, was.next].filter(Boolean);
  // Through a door the tiles are another room's: the walk ended in it.
  // Oak stood at his place on the next tile of their way: the game walks them round him (`oakWalksThePlayer`), no key.
  const roundOak = Boolean(was.next && now?.oak && now.oak.x === was.next.x && now.oak.y === was.next.y);
  if (moved && now?.room === was.room && !roundOak && !allowed.some((tile) => tile.x === moved.x && tile.y === moved.y)) {
    steered.push({ key, was, now });
  }
  const said = now?.tale ?? was.tale;
  if (said && taleHeard.at(-1) !== said) {
    taleHeard.push(said);
    console.log(`     Oak, walking: ${said}`);
    return { said };
  }
  return {};
};

/** The floor arrow's tile, if a visible thought bubble covers any of it: what covers it and where. */
const ARROW_UNDER_A_BUBBLE = `const m = b.yardWayMark; if (!m) return null; const s = { x: m.spot.x * 16, y: m.spot.y * 16 };
  const bubbles = [...b.thoughts.values(), ...(b.shoreKeeper ? [b.shoreKeeper.bubble] : [])].filter((t) => t.visible && t.alpha > 0);
  const over = bubbles.find((t) => { const r = t.getBounds(); return r.x < s.x + 16 && r.x + r.width > s.x && r.y < s.y + 16 && r.y + r.height > s.y; });
  return over ? { spot: m.spot, bubble: { x: over.x, y: over.y } } : null;`;

/** What each tour says, in order: every one of these must be heard, in this order. */
const OWN_WAY_ENDING = [
  /^OAK: "You've got the GIRL'S SUN HAT! Come on, this way!"$/,
  /^OAK: "Off you go, then! I know the way\."$/,
  /^You handed over the SUN HAT\.$/,
  /^Oak on the radio: that was the last of the cloud!/,
  /^Oak on the radio: now come and find me in THE RAID ARENA!$/,
];
const EXPECTED = ownWay && mission === LADDER.length ? OWN_WAY_ENDING : {
  1: [
    // Said out at THE RAID ARENA's door: he no longer leads, so no "Follow me!".
    /^OAK: "(Let's get .+ to|Come meet) JOY!"$/,
    /^JOY: "Oh, thank you - my MEDICINE BAG!"$/,
    /^JOY: "Come with me!"$/,
    /^You handed over the MEDICINE BAG\.$/,
    /^JOY: "I'll take .* for a moment\."$/,
    /^JOY: "We've restored your Pokémon to full health\."$/,
    /^JOY: "Here - LEFTOVERS for .+ to hold!"$/,
    /^OAK: "The POLICEMAN wants a word\. This way!"$/,
    /^POLICEMAN: "TEAM PLANET's MEOWTH robbed your house!"$/,
    /^POLICEMAN: "It's in THE CROSSING with the key\."$/,
    /^OAK: "To the rail! And mind that MEOWTH!"$/,
  ],
  2: [
    /^OAK: "The BOLTHOLE KEY! Let's give it back\."$/,
    /^OAK: "OFFICER! Look what turned up\."$/,
    /^You handed over the BOLTHOLE KEY\.$/,
    /^OAK: "Well\? Let's see your house open!"$/,
    /^OAK: "In you go - it's yours!"$/,
    // Said as they come back out of the house to him, not before they go in;
    // his parcel waits for them at his lab's cloud.
    /^OAK: "You're free to explore now! .+"$/,
  ],
  3: ownWay
    ? [/^OAK: "You've got my PARCEL! Come on, this way!"$/, /^OAK: "Off you go, then! I know the way\."$/]
    : [
        /^OAK: "You've got my PARCEL! Come on, this way!"$/,
        /^You handed over OAK'S PARCEL\.$/,
        /^OAK: "BROCK asking for help\? That's a first!"$/,
        /^BROCK: "TEAM PLANET took my tools! BROCK'S CRATE/,
        // His signposts wait until the crate is home: one job at a time.
        /^OAK: "I'm off back to my lab\. Well done!"$/,
      ],
  4: [
    /^OAK: "You've got BROCK'S CRATE! Come on, this way!"$/,
    /^You handed over BROCK'S CRATE\.$/,
    // His workshop awake, he takes them in to show them what he builds (the captain, 16 Dec 2026).
    /^BROCK: "Come in\. I'll show you\."$/,
    /^OAK: "Down to the cove! The ANGLER's waiting\."$/,
    /^ANGLER: "TEAM PLANET pinched my TACKLE BOX/,
    // His board, once and in one line.
    /^OAK: "There's a job on my board too, whenever you like\."$/,
  ],
}[mission] ?? (ownWay ? [/^OAK: "You've got .*! Come on, this way!"$/, /^OAK: "Off you go, then! I know the way\."$/] : [
  /^OAK: "You've got .*! Come on, this way!"$/,
  /^You handed over /,
  ...(mission < LADDER.length
    ? [/^OAK: "(?!I'm off)[^"]*"$/, oakIsOff]
    : [/^OAK: "That was the last of the cloud! The whole harbour, awake again\."$/, /^OAK: "And every one of them has you to thank\. (?:Now, to the telescope!|I'll be in my lab!)"$/]),
]);

try {
  const wait = (ms, frameMs = 100) =>
    live
      ? new Promise((done) => setTimeout(done, Math.max(1, Math.ceil(ms / frameMs)) * frameMs))
      : page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / frameMs))}, ${frameMs})`);
  const until = async (expression, what = expression, frameMs = 100) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(frameMs, frameMs);
    }
    await page.screenshot(join(outDir, 'never-saw.png'));
    throw new Error(`never saw ${what} (${join(outDir, 'never-saw.png')})`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  let shots = 0;
  pictureTheLead = () => shot('oak-a-step-ahead', true);
  stepAFrame = () => wait(50, 50);
  const shot = async (name, inStrip = false) => {
    // A key press takes a phone out of touch play; a touch puts it back, as the phone would show it.
    if (phone) {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await wait(100);
    }
    shots += 1;
    const path = join(outDir, `${String(shots).padStart(2, '0')}-${name}.png`);
    await page.screenshot(path);
    console.log(`     ${path}`);
    if (inStrip) strip.push(path);
  };
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
  const state = () =>
    page.evaluate(`(() => { const b = ${BASE}; if (!b?.ready) return null; const e = b.escort; return {
      line: b.dialogBox.visible ? b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : '',
      phase: b.walkingWithOak?.() ? 'with-oak' : b.onOaksWalk?.()?.trail ? 'walked-by-oak' : b.upTheHall ? 'up-the-hall' : e?.phase ?? (b.toJoysDoor ? 'to-her-door' : b.followingIn ? 'after-her' : b.joysBagWaits ? 'up-to-her-counter' : b.atJoysCounter ? 'at-her-counter' : b.brocksShowWaits ? 'up-to-his-bench' : b.brocksShow ? 'his-show' : null), tile: b.currentTile, room: b.place.room?.room?.id ?? null,
      oak: e?.oak ? { tile: e.oak.tile, gone: e.oak.gone } : null, walkers: b.walkers.length,
      stamp: Boolean(b.missionStamp), door: Boolean(b.boltholeDoor), oakWaits: Boolean(b.oakAtTheHouseDoor), naming: Boolean(b.namePrompt),
      keeper: b.shoreKeeper ? { id: b.shoreKeeper.mission.errand.id, at: b.shoreKeeper.mission.shore, shown: b.shoreKeeper.sprite.visible } : null,
      way: b.yardWayMark ? { x: b.yardWayMark.spot.x, y: b.yardWayMark.spot.y } : null,
      spot: e?.spot ?? null, short: e?.short ?? null, tale: b.tale?.teller?.line ?? null,
      offBeat: [...(b.offTheirBeat ?? [])],
      cheer: b.cheer?.describeForTest() ?? null,
      hallWalk: b.hallWalk ? { leg: b.hallWalk.leg, oak: b.hallWalk.oak.tile } : null,
      partsLanded: b.brocksShow?.partsLanded ?? null,
      oakAtTheRail: Boolean(b.figures?.get('prof-oak')?.visible), runner: Boolean(b.runnerWayMarks), looking: Boolean(b.cloudLook), withOak: Boolean(b.oakGoingHome),
    }; })()`);

  // --- A raid, out by any exit, and its result ---------------------------------
  if (tab) {
    // The tab another driver left in the hall, the mission's thing home.
    console.log(`carrying on in tab ${tab} with: ${JSON.stringify(await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress`))}`);
  } else {
    await page.send('Page.navigate', { url: url.toString() });
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate('localStorage.clear()');
    await page.send('Page.reload', {});
    await deploy(page, url.toString(), { press, click, until, wait, paused: !live, starter: 'Charmander', hp: 7 });
    await until(sceneIs('world'), 'the raid');
    await wait(1500);
    await page.evaluate(`(() => { const w = ${WORLD}; const points = w.extractionPointsForCurrentMap(); w.extractThrough(points.find((p) => w.isExtractionOpen(p)) ?? points[0]); })()`);
    await until(`Boolean(document.querySelector('[data-continue]'))`, 'the result');
    // The mission's thing came home in the pack, and the harbour stands as it did when it went.
    await page.evaluate(`(() => {
      const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      const p = save.raidProgress;
      const errand = (id, status) => { p.errands = (p.errands ?? []).filter((e) => e.id !== id); p.errands.push({ id, status, found: 1, lossesHeard: 0 }); };
      // The missions before this one handed over, and this one's thing home in the vault.
      const ladder = ${JSON.stringify(LADDER)};
      p.cloudEarned = ${mission}; p.cloudLifted = ${mission - 1};
      // A raid for every mission at least, as a save that brought them home has had: the
      // one raid the driver plays left the harbour showing a newcomer the way to the
      // arena, its red arrow at the screen's edge all through the walk (\`showsTheWayToTheArena\`).
      p.raidRecord = { 'greystone-vale': { deployed: ${mission}, extracted: ${mission}, wiped: 0 } };
      // Past the fourth walk, Oak has said there is a job on his board (\`oakGoodbye\`).
      if (${mission} > 4) { p.firstWordsHeard = [...new Set([...(p.firstWordsHeard ?? []), 'oaksBoard'])]; }
      if (${toldBefore} > 0) p.arenaTaleTold = ${toldBefore};
      ladder.slice(0, ${mission - 1}).forEach((id) => { errand(id, 'completed'); delete save.stash.items[id]; });
      errand(ladder[${mission - 1}], 'started');
      save.stash.items[ladder[${mission - 1}]] = 1;
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    })()`);
    await wait(2000);
    await press('Enter');
  }
  await until(`${GAME}.scene.isActive('base') && ${BASE}.ready`, 'the hall');
  const savedAtStart = await saved();

  // --- The tour: read every line, and picture each beat ------------------------
  const heard = [];
  const NAME_ASKED = 'YOUR NAME?';
  let last = '';
  let sawStamp = false;
  let sawDoor = false;
  let sawCheer = null;
  let spokeToKeeper = false;
  let outside = false;
  let reloaded = null;
  let wentIn = false;
  let cameOut = false;
  let bedJump = false;
  let bedThen = null;
  let inTheHall = null;
  let upTheHall = null;
  /** The walks that end in the hall with him: to the rail after the first mission, and to the telescope after the last. */
  const toTheHall = mission === 1 || (mission === LADDER.length && !ownWay);
  let firstGym = null;
  let sawLook = false;
  // Mission 4: into BROCK'S WORKSHOP behind him, his show at his bench, and his screen.
  let brocksShow = null;
  let brocksScreen = null;
  let outOfTheWorkshop = false;
  let quiet = 0;
  // Out of a room as a player goes: down to its mat and through it, by keys -
  // never lifted out, which would step past whatever walking out sets off.
  const walkOut = async (room) => {
    await page.keyDown('ArrowDown');
    for (let step = 0; step < 120 && (await state())?.room === room; step += 1) {
      await wait(50, 50);
    }
    await page.keyUp('ArrowDown');
  };
  for (let i = 0; i < 2400; i += 1) {
    // His screen, opened on the build he showed them: pictured, and closed with BACK.
    if (!before && mission === 4 && !brocksScreen && (await page.evaluate(sceneIs('workshop')))) {
      await wait(800);
      brocksScreen = await page.evaluate(`({ named: String(document.querySelector('.workshop-menu .kit-name')?.textContent ?? '').replace(/\\s+/g, ' ').trim() })`);
      console.log(`     his screen, on: ${brocksScreen.named}`);
      await shot('his-workshop-screen', true);
      await press('Escape');
      await until(`${GAME}.scene.isActive('base') && ${BASE}.ready`, 'back in his workshop');
      await wait(800);
      brocksScreen.after = await state();
      console.log(`     back at his bench: ${JSON.stringify({ room: brocksScreen.after?.room, way: brocksScreen.after?.way })}`);
      await shot('back-at-his-bench', true);
      quiet = 0;
      continue;
    }
    const at = await state();
    quiet = at?.line || at?.phase ? 0 : quiet + 1;
    if (before && outside && quiet > 60) {
      break;
    }
    // Nobody takes them anywhere: they walk out of the hall on their own.
    if (before && mission >= 2 && at?.room && quiet > 150) {
      await page.evaluate(`(() => { const b = ${BASE}; b.leaveRoom(b.place.room.room); })()`);
      quiet = 0;
      await wait(1500);
      continue;
    }
    if (before && !outside && at?.room === null && quiet > 30) {
      outside = true;
      await shot('out-alone', true);
    }
    if (!at) {
      await wait(100);
      continue;
    }
    // YOUR NAME?, pictured once and put among the lines where it came; LATER
    // takes no press for its first moment on the page's own clock, so it is
    // pressed until the screen has gone.
    if (at.naming) {
      if (heard.at(-1) !== NAME_ASKED) {
        heard.push(NAME_ASKED);
        console.log(`     asked: ${NAME_ASKED}`);
        await shot('your-name', true);
      }
      await page.evaluate(
        typedName === undefined
          ? `document.querySelector('[data-name-away]')?.click()`
          : `(() => { const field = document.querySelector('[data-name-field]'); if (field && field.value !== ${JSON.stringify(typedName)}) { field.value = ${JSON.stringify(typedName)}; field.dispatchEvent(new Event('input')); } document.querySelector('[data-name-ok]')?.click(); })()`,
      );
      await wait(300);
      continue;
    }
    // Walked by Oak (or in after Joy): every key mashed against the walk, and none of it steers.
    if (!before && (at.phase === 'walked-by-oak' || at.phase === 'to-her-door') && !at.line) {
      const frame = await mashAWalkFrame();
      if (!before) await sampleLead();
      if (frame?.said) await shot(`oak-tells-${taleHeard.length}`, true);
      quiet = 0;
      continue;
    }
    // Up to Oak where he waits, or up to Joy's counter, on their own feet where the floor arrow points:
    // the keeper he is walking to, her door, the tile before her counter,
    // THE BOLTHOLE's door (`followTheWay.mjs`).
    if (!before && (at.phase === 'with-oak' || at.phase === 'after-her' || at.phase === 'up-to-her-counter' || at.phase === 'up-to-his-bench') && !at.line) {
      // The floor arrow, from the frame it is on the screen: under nobody's
      // thought bubble, so it can be seen (the missions 8-14 phone run: under the
      // DOCK WORKER's and the ATTENDANT's, faced from the tile above them, it was
      // wholly hidden). Two steps short of the spot, the walk is pictured once:
      // the arrow, the keeper and where Oak is.
      let sawTheArrow = false;
      let nearIt = false;
      const walked = await followTheWay(page, {
        base: (expression) => page.evaluate(`(() => { const b = ${BASE}; return ${expression}; })()`),
        advance: async () => {
          await wait(50, 50);
          if (!before) await sampleLead();
          if (sawTheArrow && nearIt) {
            return;
          }
          const seen = await page.evaluate(`(() => { const b = ${BASE}; const m = b.yardWayMark; if (!m) return null; const v = b.cameras.main.worldView;
            const steps = Math.abs(m.spot.x - b.currentTile.x) + Math.abs(m.spot.y - b.currentTile.y);
            const onScreen = v.contains(m.spot.x * 16 + 8, m.spot.y * 16 + 8);
            return { steps, onScreen, under: onScreen ? (() => { ${ARROW_UNDER_A_BUBBLE} })() : null }; })()`);
          if (seen?.onScreen && !sawTheArrow) {
            sawTheArrow = true;
            if (seen.under) {
              arrowsHidden.push(seen.under);
              console.log(`     the floor arrow is under a thought bubble: ${JSON.stringify(seen.under)}`);
              await shot('arrow-under-a-bubble', true);
            }
          }
          if (seen?.steps === 2 && !nearIt) {
            nearIt = true;
            await shot('two-steps-short', true);
          }
        },
        // Stopped short on the way to the arrow: who by, pictured.
        stopped: async ({ at: where, direction }) => {
          const by = await page.evaluate(`(() => { const b = ${BASE}; const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[${JSON.stringify(direction)}]; const ahead = { x: ${where.x} + d[0], y: ${where.y} + d[1] }; const oak = b.escort?.oak; return { ahead, oak: oak && !oak.gone && oak.tile.x === ahead.x && oak.tile.y === ahead.y, spot: b.escort?.spot ?? null }; })()`);
          stops.push({ at: { x: where.x, y: where.y }, direction, ...by });
          console.log(`     stopped short on the way to the arrow: ${JSON.stringify(stops.at(-1))}`);
          await shot(by.oak ? 'oak-in-the-lane' : 'stopped-short', true);
        },
      });
      console.log(`     walked to the arrow: ${walked.ended}, ${walked.keys} keys, stopped ${walked.stalls} times`);
      quiet = 0;
      continue;
    }
    // At Brock's bench: the parts hop out of his crate into the bay he chalked, pictured as they land.
    if (!before && at.phase === 'his-show') {
      if (!brocksShow && at.partsLanded >= 1) {
        brocksShow = { landed: at.partsLanded, parts: await page.evaluate(`${BASE}.brocksShow.plan.hops.length`) };
        await shot('his-show-first-part-in', true);
      }
      if (brocksShow && !brocksShow.allIn && at.partsLanded === brocksShow.parts) {
        brocksShow.allIn = true;
        await shot('his-show-all-in', true);
      }
      await wait(50, 50);
      quiet = 0;
      continue;
    }
    // Shown his workshop and back from his screen: out of his door, where Oak waits - by keys.
    if (!before && mission === 4 && brocksScreen && !outOfTheWorkshop && at.room === 'brocks-workshop' && !at.line && at.phase === null) {
      outOfTheWorkshop = true;
      await walkOut('brocks-workshop');
      await until(`${BASE}.ready && !${BASE}.place.room`, 'back out in the yard');
      quiet = 0;
      continue;
    }
    // In the Center with Joy's bag handed over: they walk out of her door, where Oak waits - by keys, as a player does.
    if (!before && mission === 1 && at.room === 'pokemon-centre' && !at.line && at.phase === null && quiet > 10) {
      await shot('joy-done', true);
      await walkOut('pokemon-centre');
      quiet = 0;
      await wait(1500);
      continue;
    }
    // Sent in at THE BOLTHOLE's door, Oak waiting beside it: in they go, look round, and out again.
    if (!before && mission === 2 && !wentIn && at.room === null && at.oakWaits && !at.line && at.phase === null) {
      wentIn = true;
      await press('ArrowUp');
      await until(`${BASE}.ready && ${BASE}.place.room?.room?.id === 'bolthole'`, 'inside THE BOLTHOLE');
      // A step in off the mat, and the partner to its cushion: the last step of
      // its trot, onto it, halfway (a jump, on a build with one), then settled on it.
      await wait(600);
      await press('ArrowUp');
      const lastStep = `(() => { const t = ${BASE}.partner?.trot; return Boolean(t?.started && t.settles && t.index === t.path.length - 1 && t.elapsedMs >= 50); })()`;
      for (let frame = 0; frame < 150 && !(await page.evaluate(lastStep)); frame += 1) {
        await wait(20, 20);
      }
      bedJump = await page.evaluate(lastStep);
      if (bedJump) await shot('onto-its-bed', true);
      await wait(2500);
      await shot('in-the-house', true);
      // A walk about the room, two steps up from the mat: the partner rests on
      // its bed until they go (the captain's pick, 7 Dec 2026, kept by firstmate's on 10 Dec).
      const from = await page.evaluate(`({ ...${BASE}.currentTile })`);
      await page.keyDown('ArrowUp');
      for (let step = 0; step < 80 && (await page.evaluate(`${BASE}.currentTile.y`)) > from.y - 2; step += 1) {
        await wait(50, 50);
      }
      await page.keyUp('ArrowUp');
      await wait(1500);
      bedThen = await page.evaluate(`(() => { const b = ${BASE}; const p = b.partner?.place.tile; const t = b.currentTile; return { partner: p ? { ...p } : null, player: { ...t }, atHeel: Boolean(p && Math.abs(p.x - t.x) + Math.abs(p.y - t.y) === 1), onItsBed: Boolean(p && b.partner?.bedTile && p.x === b.partner.bedTile.x && p.y === b.partner.bedTile.y) }; })()`);
      console.log(`     walked about the house: ${JSON.stringify(bedThen)}`);
      await shot('about-the-house', true);
      await walkOut('bolthole');
      await until(`${BASE}.ready && !${BASE}.place.room`, 'back out in the yard');
      cameOut = true;
      quiet = 0;
      continue;
    }
    // "To the rail!", walked: in the hall with Oak, walked up the runner behind
    // him, every key mashed against it, until they are at its top and he is in
    // his place at the rail.
    if (!before && toTheHall && outside && at.room === 'raid-arena' && !at.line && !inTheHall) {
      inTheHall = { ...at };
      await shot('into-the-hall-with-oak', true);
      for (let step = 0; step < 600 && (await page.evaluate(`Boolean(${BASE}.upTheHall)`)); step += 1) {
        const frame = await mashAWalkFrame();
        await sampleLead();
        if (frame?.said) await shot(`oak-tells-${taleHeard.length}`, true);
        if (step === 20) await shot('up-the-runner-with-oak', true);
      }
      inTheHall.walkedUp = await page.evaluate(`(() => { const b = ${BASE}; return { tile: { ...b.currentTile }, up: !b.upTheHall }; })()`);
      if (mission === LADDER.length) {
        // The glass opens by itself on the last step, and swings to the first gym.
        await until(`${BASE}.telescope?.isOpen === true`, 'the telescope');
        await shot('the-glass-opens', true);
        await until(`!${BASE}.telescope.rules.isSwinging`, 'the glass at rest');
        await wait(900);
        firstGym = await page.evaluate(`${BASE}.telescope.describeForTest()`);
        await shot('the-first-gym', true);
        await press('Escape');
        await until(`!${BASE}.telescope`, 'the hall again');
      }
      await until(`!${BASE}.hallWalk`, 'Oak in his place at the rail');
      upTheHall = await state();
      await wait(800);
      await shot('oak-at-the-rail', true);
      break;
    }
    if (!outside && at.room === null && at.oak) {
      outside = true;
      await shot('out-with-oak', true);
      // On a phone the pad offers nothing a walk ignores: every frame of it ends
      // before the harbour reads its lists, so THINGS lit under it was a dead key.
      if (phone && !before) {
        const tray = await page.evaluate(`[...document.querySelectorAll('.tp-chip:not(.is-spare)')].map((c) => (c.classList.contains('is-inert') ? \`(\${c.textContent})\` : c.textContent))`);
        check(tray.length > 0 && tray.every((label) => label === 'LOOK' || label.startsWith('(')), `the pad offers only LOOK while Oak walks the player (${tray.join(', ')})`);
      }
      if (ownWay) {
        await wait(1200);
        await shot('your-own-way-named', true);
        await press('Escape');
        await wait(200);
        continue;
      }
      // A save come back to mid-walk: reloaded, and CONTINUE on the title.
      if (reloadMidWalk && !reloaded) {
        await wait(1200);
        await shot('before-the-reload', true);
        const lifted = (await saved()).raidProgress.cloudLifted;
        await page.send('Page.reload', {});
        await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
        if (!live) await page.evaluate(`${GAME}.pauseLoop()`);
        for (let guard = 0; guard < 60 && !(await page.evaluate(`${GAME}.scene.isActive('base') && ${BASE}.ready`)); guard += 1) {
          const title = await page.evaluate(`(() => { const t = ${GAME}.scene.getScene('title'); document.querySelector('[data-name-away]')?.click(); return Boolean(t?.sys.isActive() && !t.naming && !t.hasStarted); })()`);
          if (title) await press('Space');
          await wait(500);
        }
        await until(`${GAME}.scene.isActive('base') && ${BASE}.ready`, 'CONTINUE, into the harbour');
        await wait(2500);
        reloaded = { ...(await state()), liftedBefore: lifted, liftedAfter: (await saved()).raidProgress.cloudLifted, toldBefore: (await saved()).raidProgress.arenaTaleTold ?? 0 };
        console.log(`     after the reload: ${JSON.stringify(reloaded)}`);
        await shot('after-the-reload', true);
        // Said again from beside them, it is the same line heard: read, and counted once.
        if (heard.at(-1) === reloaded.line) heard.pop();
        last = '';
        quiet = 0;
        continue;
      }
    }
    if (at.stamp && !sawStamp) {
      sawStamp = true;
      await wait(400);
      await shot('the-ribbon-stamped', true);
    }
    // The harbour's ending: a picture once every thing is up and the sky is full.
    if (at.cheer && !sawCheer && at.cheer.badges === LADDER.length && at.cheer.fireworks >= 4) {
      sawCheer = at.cheer;
      await wait(300);
      await shot('the-harbour-awake', true);
    }
    // Once he has said it, the view goes with him to his lab's cloud, and is
    // pictured along the way until it is back with the player.
    if (at.looking && !sawLook && mission === 2 && cameOut) {
      sawLook = at.withOak && !at.line && heard.some((line) => /free to explore/.test(line)) ? 'with-oak' : 'elsewhere';
      for (let frame = 1; frame <= 8 && (await state())?.looking; frame += 1) {
        await shot(`the-view-goes-with-oak-${frame}`, frame === 2 || frame === 4);
        await wait(700);
      }
    }
    if (at.door && !sawDoor) {
      sawDoor = true;
      await wait(500);
      await shot('the-door-up', true);
    }
    if (at.line && at.line !== last) {
      await wait(2500);
      const line = (await state())?.line ?? at.line;
      last = line;
      heard.push(line);
      console.log(`     said: ${line}`);
      const beat = EXPECTED.findIndex((pattern) => pattern.test(line));
      await shot(`said-${heard.length}`, beat === 0 || beat === EXPECTED.length - 1 || /POLICEMAN|OFFICER|Well|MEDICINE BAG|LEFTOVERS/.test(line));
      await press('Space');
      await wait(300);
      // Joy's counter: the bag set down beside her, and her machine at work.
      if (/^You handed over the MEDICINE BAG/.test(line)) {
        await wait(700);
        await shot('the-bag-on-her-counter');
      } else if (/few seconds\.$/.test(line)) {
        await wait(1500);
        await shot('on-her-machine', true);
      }
      continue;
    }
    // Their own way at the last mission: the COURSE KEEPER, spoken to, takes it.
    if (ownWay && mission === LADDER.length && outside && !spokeToKeeper && !at.line && at.phase === null && !at.cheer && quiet > 40) {
      spokeToKeeper = true;
      // Her bank is awake, so Bram is about the harbour on his beat rather than at a shore: spoken to there.
      await page.evaluate(`(() => { const b = ${BASE}; b.speakForFavour({ id: 'course-keeper' }, b.currentTile); })()`);
      continue;
    }
    // Home from the first raid, "To the rail!" goes on into the hall: the tour
    // ends there, or with nothing more happening a few seconds after it (a
    // build where Oak goes back alone).
    const hallDue = toTheHall && !before && at.room !== 'raid-arena' && quiet < 30;
    if (outside && !at.line && at.phase === null && !at.stamp && !hallDue && !at.looking && heard.some((line) => EXPECTED[EXPECTED.length - 1].test(line))) {
      break;
    }
    // Back from the reload with nobody to walk on with: nothing more will happen.
    if (reloaded && !at.line && at.phase === null && !at.stamp && quiet > 150) {
      break;
    }
    await wait(100);
  }
  // Home with the key, the parcel is not called after them any more: Oak is at
  // his lab's cloud with it in his bubble, and walked up to, he says it and its
  // ribbon comes down.
  const atTheLab = [];
  if (!before && mission === 2) {
    await until(`${BASE}.walkers.length === 0 && !${BASE}.escort && !${BASE}.cloudLook`, "Oak at his lab's cloud");
    await wait(600);
    await shot('oak-at-his-lab-with-the-parcel', true);
    const spot = await page.evaluate(`(() => { const b = ${BASE}; return ${BESIDE_THE_KEEPER}; })()`);
    const walked = await followTheWay(page, { base: (expression) => page.evaluate(`(() => { const b = ${BASE}; return ${expression}; })()`), advance: () => wait(50, 50), goal: spot });
    check(walked.ended === 'there', `walked up to Oak at his lab's cloud (${walked.ended}, ${JSON.stringify(spot)})`);
    await press('Space');
    for (let i = 0; i < 400; i += 1) {
      const at = await state();
      if (at?.stamp && !sawStamp) {
        sawStamp = true;
        await wait(400);
        await shot('the-parcel-ribbon-stamped', true);
      }
      if (at?.line && at.line !== last) {
        await wait(1200);
        last = (await state())?.line ?? at.line;
        heard.push(last);
        atTheLab.push(last);
        console.log(`     said at his lab: ${last}`);
        await shot(`said-at-the-lab-${atTheLab.length}`);
        await press('Space');
        await wait(300);
        continue;
      }
      if (atTheLab.length > 0 && !at?.line && !at?.stamp && at?.phase === null) break;
      await wait(100);
    }
  }
  await wait(4000);
  await shot('their-own-again', true);
  const end = await state();
  if (before) {
    process.exitCode = 0;
    throw Object.assign(new Error('before: pictures only'), { before: true });
  }

  let from = 0;
  for (const pattern of EXPECTED) {
    const found = heard.findIndex((line, index) => index >= from && pattern.test(line));
    check(found >= 0, `heard ${pattern}`);
    if (found >= 0) from = found + 1;
  }
  if (names) {
    const asked = heard.indexOf(NAME_ASKED);
    check(heard.filter((line) => line === NAME_ASKED).length === 1, 'YOUR NAME? was asked once');
    // The hall has finished with them first,
    // and Oak leads off straight after: nothing is said between the two.
    check(asked >= 0 && EXPECTED[0].test(heard[asked + 1] ?? ''), `YOUR NAME? came once the hall had finished, and the tour straight after it (${JSON.stringify(heard.slice(Math.max(0, asked - 1), asked + 2))})`);
  }
  if (!ownWay && mission < LADDER.length) check(sawStamp, 'a mission ribbon was stamped on the screen');
  if (!before) {
    // Oak walks them: on every walk of his, the keys steered nothing, and his tale was told a line at a time, never again.
    console.log(`     walked by Oak: ${walkedFrames.count} frames, a key held against the walk on each`);
    // Their own way is taken on the first steps out, before a key is held against him or a line of the tale is up long.
    if (!ownWay) check(walkedFrames.count > 0, 'Oak walked them somewhere, with the keys held against him');
    check(steered.length === 0, `no key steered the player off the way Oak walked them (${JSON.stringify(steered.slice(0, 3))})`);
    const taleFrom = reloaded?.toldBefore ?? Number(savedAtStart?.raidProgress?.arenaTaleTold ?? 0);
    const told = (await saved()).raidProgress.arenaTaleTold ?? 0;
    console.log(`     Oak's tale on these walks: ${JSON.stringify(taleHeard)} (told ${taleFrom} before, ${told} now)`);
    check(new Set(taleHeard).size === taleHeard.length, 'no line of the tale was said twice');
    check(taleHeard.every((line, index) => index === 0 || ARENA_TALE.indexOf(line) === ARENA_TALE.indexOf(taleHeard[index - 1]) + 1), 'the tale was told in its order');
    check(taleHeard.length === 0 || ARENA_TALE.indexOf(taleHeard[0]) === taleFrom, 'the tale took up where the last walk left it');
    if (!ownWay) check(told === taleFrom + taleHeard.length, `the save has heard every line said and no other (${told})`);
    // The first mission's four walks tell the why; every later walk of his goes on with it until it is told.
    if (taleFrom < ARENA_TALE.length && !ownWay) check(taleHeard.length >= (mission === 1 ? 4 : 1), `Oak told some of his tale on the way (${taleHeard.length} lines)`);
    if (mission === 1) check(taleHeard.at(-1) === ARENA_TALE[3], `up the hall to the rail, he says why they jump (${JSON.stringify(taleHeard.at(-1))})`);
    check(stops.filter((stop) => stop.oak).length === 0, `walked straight to the floor arrow, never stopped short against Oak (${JSON.stringify(stops)})`);
    check(arrowsHidden.length === 0, `the floor arrow was never under a thought bubble (${JSON.stringify(arrowsHidden)})`);
    // Oak leads, a step ahead: ahead of them most of the way, and never more
    // than LEAD_REACH from them while he walks ahead. Level with them or behind -
    // gone round, or stepping off their walk to his place - he is not waited on.
    const walkingFrames = led.filter((frame) => frame.walking && frame.ahead);
    const furthest = Math.max(0, ...walkingFrames.map((frame) => frame.apart));
    const ahead = led.filter((frame) => frame.ahead).length;
    console.log(`     Oak leading: ${led.length} frames, ahead of them on ${ahead}, at most ${furthest} steps from them while he walked ahead`);
    const far = walkingFrames.filter((frame) => frame.apart > LEAD_REACH);
    if (far.length > 0) console.log(`     further than ${LEAD_REACH}: ${JSON.stringify(far.slice(0, 6))}`);
    if (led.length > 0) {
      check(furthest <= LEAD_REACH, `Oak walked no further than ${LEAD_REACH} steps ahead of them (at most ${furthest})`);
      check(ahead >= led.length / 2, `Oak was ahead of them most of the way, leading (${ahead} of ${led.length} frames)`);
    }
  }
  if (reloadMidWalk) {
    check(reloaded?.liftedAfter === reloaded?.liftedBefore, `the reload lifted no cloud: the walk is still owed (${reloaded?.liftedBefore} then ${reloaded?.liftedAfter})`);
    const beside = reloaded?.oak ? Math.abs(reloaded.oak.tile.x - reloaded.tile.x) + Math.abs(reloaded.oak.tile.y - reloaded.tile.y) : Infinity;
    check(beside <= 2 && reloaded.short === true, `back from the reload, Oak is beside them, and ESC still lets them go (${beside} steps off, short ${reloaded?.short})`);
    check(/^OAK: /.test(reloaded?.line ?? ''), `and says where they are off to (${JSON.stringify(reloaded?.line)})`);
  }
  const progress = (await saved()).raidProgress;
  if (mission === LADDER.length) {
    check(Boolean(sawCheer), `every mission's thing rose over the player, and fireworks went up (${JSON.stringify(sawCheer)})`);
    check((progress.firstWordsHeard ?? []).includes('harbourAwake'), 'the ending is heard, so it never plays twice');
    if (!ownWay) {
      check(inTheHall?.walkedUp?.up === true, `Oak walked them up THE RAID ARENA's hall (${JSON.stringify(inTheHall?.walkedUp)})`);
      check(firstGym?.card?.title === 'CERULEAN GYM', `the glass swung to the first gym (${JSON.stringify(firstGym?.card)})`);
      check(progress.firstWordsHeard.includes('firstGym'), 'shown, so it never swings by itself twice');
      check(upTheHall?.oakAtTheRail === true && upTheHall.hallWalk === null, `Oak stands in his place at the rail (${JSON.stringify(upTheHall?.hallWalk)})`);
    }
  } else {
    check(!sawCheer, 'no ending: the ladder is not done');
  }
  check(progress.cloudLifted === mission, `the save has watched the piece wake (${progress.cloudLifted})`);
  if (mission === 1) {
    // Joy puts her LEFTOVERS on the partner, so the next fight shows what they do (`ErrandReward.putOnThePartner`).
    const stash = (await saved()).stash;
    const partner = (stash.pokemon ?? []).find((each) => each.id === stash.partnerId);
    check(partner?.pokemon?.heldItemId === 'leftovers', `the partner holds JOY's LEFTOVERS (${partner?.pokemon?.heldItemId})`);
  }
  check(end?.phase === null, `the player is their own again (${JSON.stringify(end)})`);
  if (mission >= 3) {
    const next = LADDER[mission];
    await until(`${BASE}.walkers.length === 0`, 'Oak and the keeper where they belong');
    const after = await state();
    if (next) {
      check(progress.errands.find((e) => e.id === next)?.status === 'started', `the next mission is in hand (${next})`);
      check(after.keeper?.id === next && after.keeper.shown, `its keeper waits at the next cloud's edge (${JSON.stringify(after.keeper)})`);
    } else {
      check(after.keeper === null, `nobody waits at a shore: the cloud is gone (${JSON.stringify(after.keeper)})`);
    }
    check(after.offBeat.length === 0, 'everybody is back where they belong');
    if (mission === 4 && !ownWay) {
      check(brocksShow !== null, `BROCK led them into his workshop and showed them a build at his bench (${JSON.stringify(brocksShow)})`);
      check(Boolean(brocksScreen?.named), `his screen opened on a build (${JSON.stringify(brocksScreen)})`);
      check(brocksScreen?.after?.way?.x === 7 && brocksScreen.after.way.y === 11, `back from his screen, the floor arrow is on his mat, the way out to Oak (${JSON.stringify(brocksScreen?.after?.way)})`);
      check(outOfTheWorkshop, 'they walked back out of his door to Oak');
    }
    if (ownWay) {
      check(!sawStamp, 'no ribbon was stamped: they went their own way');
      if (mission === LADDER.length) {
        check(progress.errands.find((e) => e.id === LADDER[mission - 1])?.status === 'completed', 'they handed it over themselves');
      } else {
        check(progress.errands.find((e) => e.id === LADDER[mission - 1])?.status === 'started', 'the parcel is still theirs to hand over at home');
      }
    } else {
      check(progress.errands.find((e) => e.id === LADDER[mission - 1])?.status === 'completed', 'the thing was handed over');
    }
    await shot('the-next-keeper');
  } else if (mission === 1) {
    // "To the rail!" is a walk with him: in the hall together, and he in his place at the rail.
    check(inTheHall?.room === 'raid-arena', `Oak walked them back into THE RAID ARENA (${JSON.stringify(inTheHall)})`);
    check(inTheHall?.walkedUp?.up === true && inTheHall.walkedUp.tile.y < inTheHall.tile.y - 5, `Oak walked them up the runner to the rail (${JSON.stringify(inTheHall?.walkedUp)})`);
    check(Boolean(inTheHall?.hallWalk), `in the hall Oak led them up it (${JSON.stringify(inTheHall?.hallWalk)})`);
    check(upTheHall?.oakAtTheRail === true && upTheHall.hallWalk === null, `Oak stands in his place at the rail (${JSON.stringify(upTheHall)})`);
    check(upTheHall?.runner === true, "the runner's arrows light the way to the rail");
    check(end?.room === 'raid-arena' && end.phase === null, `the jump is theirs: in the hall, nothing under way (${JSON.stringify(end)})`);
  } else {
    check(sawDoor, 'the door went up');
    check(wentIn && cameOut, 'they went into THE BOLTHOLE and came back out to Oak');
    check(bedJump, 'the partner went up onto its cushion');
    check(bedThen?.onItsBed === true && !bedThen.atHeel, `walked about the house, the partner rests on its bed (${JSON.stringify(bedThen)})`);
    const sentIn = heard.findIndex((line) => /In you go/.test(line));
    const free = heard.findIndex((line) => /free to explore/.test(line));
    const parcel = heard.findIndex((line) => /got my PARCEL/.test(line));
    check(sentIn >= 0 && free > sentIn, 'the harbour is said to be theirs after the house, not in its reveal');
    check(sawLook === 'with-oak', `once he has said it, the view goes with him to his lab's cloud (${sawLook})`);
    check(!heard.some((line) => /Wait!/.test(line)), 'nobody calls "Wait!" after them off the doorstep');
    check(parcel > free && atTheLab.some((line) => /HIGH MOOR! TEAM PLANET's got my PARCEL/.test(line)), `the parcel is said when they walk up to him at his lab (${JSON.stringify(atTheLab)})`);
    check(progress.errands.find((e) => e.id === 'bolthole-key')?.status === 'completed', 'the key was handed over');
    check(progress.errands.find((e) => e.id === 'oaks-parcel')?.status === 'started', "Oak's parcel is the mission in hand");
    await until(`${BASE}.walkers.length === 0`, 'Oak and the POLICEMAN where they belong');
    const after = await state();
    check(after.keeper?.id === 'oaks-parcel' && after.keeper.shown && after.keeper.at.x === 14, `Oak stands at his lab's cloud (${JSON.stringify(after.keeper)})`);
    check(after.offBeat.length === 0, 'the POLICEMAN is back on his beat');
    // And back into THE RAID ARENA, up the runner to the rail, as the captain
    // walked it on 12 Dec 2026: "Oak's at the rail, but he's also in the cloud
    // by the poker center". There is one of him, and he is at his cloud.
    await walkIntoBase(page, 'raid-arena', { press, until, wait, hallOnly: true });
    const walkedUp = await followTheWay(page, { base: (expression) => page.evaluate(`(() => { const b = ${BASE}; return ${expression}; })()`), advance: () => wait(50, 50), goal: { x: 35, y: 56, face: 'up' } });
    await wait(600);
    await shot('the-rail-with-the-parcel-in-hand', true);
    const atTheRail = await state();
    check(walkedUp.ended === 'there' && atTheRail?.room === 'raid-arena', `walked up THE RAID ARENA to the rail (${walkedUp.ended}, ${JSON.stringify(atTheRail?.tile)})`);
    check(atTheRail?.oakAtTheRail === false, 'nobody at the rail: Oak is waiting at his lab\'s cloud, and there is one of him');
  }
} catch (error) {
  if (!error.before) throw error;
} finally {
  // A tab carried on in is left where the tour ended; its connection goes.
  if (tab) await page.close();
  await browser.close();
}
if (strip.length > 0) {
  const take = strip.slice(0, 8);
  const made = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      ...take.flatMap((path) => ['-i', path]),
      '-filter_complex',
      `${take.map((_, index) => `[${index}]scale=iw/2:ih/2:flags=neighbor[s${index}]`).join(';')};${take.map((_, index) => `[s${index}]`).join('')}xstack=inputs=${take.length}:layout=${take
        .map((_, index) => {
          const across = index % 4 === 0 ? '0' : Array.from({ length: index % 4 }, () => 'w0').join('+');
          const down = index < 4 ? '0' : Array.from({ length: Math.floor(index / 4) }, () => 'h0').join('+');
          return `${across}_${down}`;
        })
        .join('|')}:fill=black`,
      join(outDir, 'strip.png'),
    ],
    { stdio: 'inherit' },
  );
  console.log(made.status === 0 ? `     ${join(outDir, 'strip.png')}` : 'the strip was not made');
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
