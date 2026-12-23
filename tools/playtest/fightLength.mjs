// How long a trainer's fight is, played in the real game by somebody sensible:
// turns, taps and seconds, and where the seconds go.
//
//   node tools/playtest/fightLength.mjs <test-mode build url> <out dir> [--trainers=HIKER PELL,SCOUT TAM]
//     [--wild=meowth:3,...] [--starter=Bulbasaur] [--level=8] [--team=pidgey:3] [--rounds=3 | --only=N] [--potions=3] [--foes=diglett:5] [--device=phone|small|laptop]
//     [--hunter=blue] [--film] [--still] [--read=ms] [--shoot=<words>] [--shoot-turn=N] [--lines]
//
// One raid is deployed and each fight is started from the world as walking up to
// the trainer starts it, with a fresh team at the level asked for and a new
// player's three POTIONS, its rolls seeded by the round so two builds play from
// the same dice. The player throws the best hit it has and nothing else (it never
// plants LEECH SEED, as a newcomer does not), drinks a POTION under a third of
// its health, and reads every line at a person's pace: a line is read as it
// types, and tapped on `READ_MS` after it is whole, unless it shows no prompt and
// moves on by itself; a menu is looked at for `CHOOSE_MS`. The seconds are the game's own, stepped, so a slow machine only
// takes longer to say them.
//
// Every second is one of four: `typing` (a line still going up), `reading` (a
// whole line, waiting for the tap), `choosing` (a menu) and `watching` (nothing
// to press: a lunge, a health bar, a ball).
//
// `--read=` is how long a line is looked at once it is whole. A new phone player's
// 250 taps in five minutes (22 Dec 2026) were 1.2 seconds each, which is 900.
//
// `--hunter=blue` is the fight that hunter brings at that moment of the raid, matched to
// the team as a catch matches it, under the sky the raid is in. `--film` photographs the
// field every tenth of a second of the game, `film-<round>-<ms>.png`, and changes none of the seconds.
//
// `--shoot=<words>` photographs the first line of each fight that has those words
// in it (several, parted by `|`), and `--shoot-turn=N` the first line of turn N, so a build that never says
// the words still has a picture. `--shoot-moves` takes one of the moves to choose
// from, the first time they are up. `--only=N` plays round N
// alone, which is not the fight round N is after the ones before it. `--answers`
// is somebody who looks at what has happened to them: with the partner asleep they
// send out the next of the team who can stand, with it confused they do the same and
// call it back out the turn after, and they drink the POTION sooner with it asleep
// and nobody to send, or on a turn the foe has to rest. With the foe's DEFENSE up they
// throw what does not have to get through it, LEECH SEED with the rest; and with
// `--learns` they throw the first attack in the list until it goes up. Every result counts `presses` by
// what was chosen, and `buttons`, how many different things that was. `--one-button`
// never opens the bag and throws the first attack in the list every time, which is
// what pressing OK all through throws. `--shoot-answer` photographs the menu the first
// time there is something to answer, and the team it is answered from. `--raids=N` is how many raids
// the save has been on, and `--health=0.65` how much of its health the partner comes with. `--foes=` gives
// the trainer another team, which is how the softer one of a first job is timed: the
// raid keeps only the team it fields. `--partner=machop` sends out a catch instead of
// the starter, copied from somebody on the map who has one.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, NO_RAID_RESUME, deploy, sceneIs } from './deploy.mjs';

const CHOOSE_MS = 800;
const SETTLE_MS = 700;
const FRAME_MS = 50;
const GIVE_UP_MS = 15 * 60_000;

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'fight-length'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const DEVICES = { phone: { width: 412, height: 915 }, small: { width: 375, height: 667 }, laptop: { width: 1280, height: 720 } };
const deviceName = option('device', 'laptop');
const device = DEVICES[deviceName];
const starter = option('starter', 'Bulbasaur');
const level = Number(option('level', 8));
const team = option('team', '').split(',').filter(Boolean).map((each) => each.split(':'));
const partner = option('partner', '');
const foesAsked = option('foes', '').split(',').filter(Boolean).map((each) => each.split(':'));
const rounds = Number(option('rounds', 3));
const READ_MS = Number(option('read', 350));
const only = Number(option('only', 0));
const potions = Number(option('potions', 3));
const health = Number(option('health', 1));
const words = option('shoot', '').split('|').filter(Boolean);
const shootTurn = Number(option('shoot-turn', 0));
const wild = option('wild', '').split(',').filter(Boolean).map((each) => each.split(':'));
const hunter = option('hunter', '');
const filming = args.includes('--film');
const answers = args.includes('--answers');
const oneButton = args.includes('--one-button');
const learns = args.includes('--learns');
const names = hunter ? [hunter.toUpperCase()] : wild.length > 0 ? wild.map(([id, at]) => `WILD ${id.toUpperCase()} ${at}`) : option('trainers', 'HIKER PELL').split(',');
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: device });
try {
  const page = await browser.openPage('about:blank', { init: NO_RAID_RESUME });
  if (deviceName !== 'laptop') {
    await page.send('Emulation.setDeviceMetricsOverride', { ...device, deviceScaleFactor: 1, mobile: true });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  }
  if (args.includes('--still')) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / 100))}, 100)`);
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 900; guard += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, after = 200) => {
    await page.tap(code, 0);
    await wait(after);
  };
  const click = (text) =>
    until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
  await deploy(page, url, { press, click, until, wait, paused: true, starter, level, raids: Number(option('raids', 4)), missions: 3 });

  const start = (name, round) => page.evaluate(`(() => {
    const world = ${GAME}.scene.getScene('world');
    const wild = ${JSON.stringify(wild[names.indexOf(name)] ?? null)};
    const hunts = ${JSON.stringify(hunter)};
    const met = wild || hunts ? null : world.trainerEncounters.find((each) => each.trainer.name === ${JSON.stringify(name)});
    if (!wild && !met && !hunts) return null;
    const lead = world.party.pokemon[0];
    const Pokemon = lead.constructor;
    const bases = new Map(world.trainerEncounters.flatMap((each) => [...each.trainer.party, ...(each.firstContractParty ?? [])]).map((each) => [each.base.id, each.base]));
    bases.set(lead.base.id, lead.base);
    const fresh = [[${JSON.stringify(partner)} || lead.base.id, ${level}], ...${JSON.stringify(team)}].map(([id, at]) => {
      if (!bases.has(id)) throw new Error('nobody on this map has a ' + id + ' to copy');
      return new Pokemon(bases.get(id), Number(at));
    });
    fresh[0].currentHp = Math.max(1, Math.round(fresh[0].maxHp * ${health}));
    const party = new world.party.constructor(fresh);
    const standing = world.party;
    if (hunts) world.party = party;
    const brought = hunts ? world.hunterFight({ id: hunts }) : undefined;
    world.party = standing;
    for (const each of brought?.party ?? []) bases.set(each.base.id, each.base);
    const foes = ${JSON.stringify(foesAsked)}.map(([id, at]) => new Pokemon(bases.get(id), Number(at)));
    const trainer = wild ? undefined : hunts ? { ...brought, ...(foes.length > 0 ? { party: foes } : {}) } : foes.length > 0 ? { ...met.trainer, party: foes } : met.trainer;
    let state = ${(round + 1) * 7919} >>> 0;
    Math.random = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
    const { textures } = ${GAME};
    if (!textures.__numbered) {
      const add = textures.addCanvas.bind(textures);
      let named = 0;
      textures.addCanvas = (key, ...rest) => add(textures.exists(key) ? key + '-' + (named += 1) : key, ...rest);
      textures.__numbered = true;
    }
    // A lost fight ends the raid, and the next round wants it still going: the
    // ending is noted instead of settled, and the world stood back up as it was.
    window.__fightLost = false;
    window.__raidAsItWas = { ...world.raidCarriage(), party: new world.party.constructor([new Pokemon(lead.base, ${level})]) };
    ${GAME}.scene.getScene('battle').resolveRunWipe = () => { window.__fightLost = true; };
    const bag = new world.bag.constructor({ potion: ${potions} });
    const against = wild ? { wild: { speciesId: wild[0], level: Number(wild[1]), shiny: false }, teachingBattle: false } : { trainer };
    world.scene.start('battle', { ...world.raidCarriage(), party, bag, ...against, hunterBattle: Boolean(hunts), weather: world.currentWeather(), ...(hunts && world.fightWash?.() ? { wash: world.fightWash() } : {}) });
    return wild ? wild.join(' ') : trainer.party.map((each) => each.base.name + ' ' + each.level).join(', ');
  })()`);

  const look = () => page.evaluate(`(() => {
    if (window.__fightLost) return { over: true, lost: true };
    if (!${sceneIs('battle')}) return { over: true };
    const battle = ${GAME}.scene.getScene('battle');
    if (!battle.state) return { mode: 'starting' };
    const said = battle.describeForTest();
    const own = battle.state.player.pokemon.base;
    const curled = ${answers} && (battle.state.enemy?.statStages?.defense ?? 0) > 0;
    const known = battle.state.player.moves;
    const plain = (index) => known[index]?.base.category === 'Physical';
    const worth = (move, index) => curled && move.name === 'Leech Seed' ? (battle.state.enemy.seededBy ? -1 : 200) : move.pp <= 0 ? -1 : move.power * (move.type === own.primaryType || move.type === own.secondaryType ? 1.5 : 1)
      * (curled && plain(index) ? 0.5 : 1) * (/NO EFFECT/.test(move.against) ? 0 : /NOT VERY/.test(move.against) ? 0.5 : /SUPER/.test(move.against) ? 2 : 1);
    const scores = (said.moves ?? []).map(worth);
    return {
      mode: said.mode, line: said.message?.text ?? '', whole: said.message?.complete ?? false, asks: battle.dialog?.prompting !== false,
      cursor: battle.selectedCommand, best: scores.indexOf(Math.max(...scores)), commands: said.commands ?? [],
      asleep: said.yours?.status === 'sleep', confused: (battle.state.player.confusionTurns ?? 0) > 0, resting: battle.state.enemy?.pendingMove?.kind === 'recharge',
      curled: (battle.state.enemy?.statStages?.defense ?? 0) > 0, first: Math.max(0, (said.moves ?? []).findIndex((move) => move.power > 0 && move.pp > 0)), moves: (said.moves ?? []).map((move) => move.name), foe: said.foe?.name,
      out: said.yours?.name, team: battle.party.pokemon.map((each) => ({ name: each.name, able: each.currentHp > 0, asleep: each.primaryStatus === 'sleep' })),
      hurt: (said.yours?.hp ?? 1) / (said.yours?.maxHp ?? 1), turns: battle.state.turnsPlayed ?? 0, outcome: said.outcome,
    };
  })()`);

  const results = [];
  for (const name of names) {
    for (let round = only ? only - 1 : 0; round < (only || rounds); round += 1) {
      await until(`${sceneIs('world')} && ${GAME}.scene.getScene('world').party?.pokemon?.length > 0`, 'the world again');
      const foes = await start(name, round);
      if (foes === null) throw new Error(`no ${name} on this raid`);
      await until(`${sceneIs('battle')} && ${GAME}.scene.getScene('battle').state && (${wild.length > 0} || ${GAME}.scene.getScene('battle').state.trainer?.name === ${JSON.stringify(name)})`, 'the fight');
      const spent = { typing: 0, reading: 0, choosing: 0, watching: 0 };
      /** Steps while nothing changes that anybody would act on: a line going up, or a blow playing out. All inside the page, which is twenty times quicker than asking each frame. */
      let filmedMs = 0;
      const frame = async () => {
        await page.evaluate(`${GAME}.stepFrames(1, ${FRAME_MS})`);
        filmedMs += FRAME_MS;
        if (filmedMs % 100 === 0) await page.screenshot(join(out, `film-${round + 1}-${String(filmedMs).padStart(6, '0')}.png`));
      };
      const watch = async (kind) => {
        if (filming) {
          await frame();
          spent[kind] += FRAME_MS;
          return;
        }
        spent[kind] += await page.evaluate(`(() => {
          const battle = ${GAME}.scene.getScene('battle');
          const line = () => {
            if (window.__fightLost || !${sceneIs('battle')} || !battle.state) return 'over';
            const { mode, message } = battle.describeForTest();
            return [mode, message?.complete ? message.text : '', battle.dialog?.prompting !== false].join('|');
          };
          const from = line(); let ms = 0;
          do { ${GAME}.stepFrames(1, ${FRAME_MS}); ms += ${FRAME_MS}; } while (line() === from && ms < 400);
          return ms;
        })()`);
      };
      const step = async (kind, ms = FRAME_MS) => {
        const frames = Math.max(1, Math.round(ms / FRAME_MS));
        if (filming) for (let each = 0; each < frames; each += 1) await frame();
        else await page.evaluate(`${GAME}.stepFrames(${frames}, ${FRAME_MS})`);
        spent[kind] += frames * FRAME_MS;
      };
      const lines = [];
      let taps = 0;
      const presses = {};
      const chose = (what) => { presses[what] = (presses[what] ?? 0) + 1; };
      let slept = false;
      let confused = false;
      /** Who was called back with a muddled head, to go straight out again. */
      let calledBack = null;
      let sending = null;
      const shot = new Set();
      let last = {};
      const shoot = async (why) => {
        // A menu or a new turn is up before the last hit has finished blinking and the bar has
        // finished falling, and both are tweens, which Phaser times by the real clock and not by
        // the stepped one. A line's own picture (`--shoot=`) is of the moment, and so are the birds
        // round a muddled head, which only fly as the menu comes up: neither is kept waiting.
        const ofTheMoment = why.startsWith('words') || (why === 'answer' && last.confused);
        for (let waited = 0; waited < SETTLE_MS && !ofTheMoment; waited += FRAME_MS) {
          await new Promise((resolve) => setTimeout(resolve, FRAME_MS));
          await step('watching');
        }
        // The keys pressed here are not what plays a phone: under a thumb the screen says OK.
        if (deviceName !== 'laptop') await page.evaluate(`(() => { window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })); ${GAME}.stepFrames(1, 1); return true; })()`);
        await page.screenshot(join(out, `${deviceName}-${name.toLowerCase().replaceAll(' ', '-')}-${round + 1}-${why}.png`));
        shot.add(why);
      };
      const tap = async (kind) => {
        await page.tap('Space', 0);
        taps += 1;
        await step(kind);
      };
      /** Picks a row of a menu, which is one tap on a phone: the cursor is put there and pressed. */
      const pick = async (row) => {
        await step('choosing', CHOOSE_MS);
        await page.evaluate(`${GAME}.scene.getScene('battle').selectedCommand = ${row}`);
        await tap('choosing');
      };
      const total = () => Object.values(spent).reduce((sum, ms) => sum + ms, 0);
      while (total() < GIVE_UP_MS) {
        const seen = await look();
        if (seen.over) {
          if (seen.lost) await page.evaluate(`(() => { ${GAME}.scene.getScene('battle').scene.start('world', window.__raidAsItWas); return true; })()`);
          break;
        }
        last = seen;
        if (seen.line && seen.mode !== 'main' && seen.line !== lines.at(-1)?.text) {
          if (lines.length > 0 && !lines.at(-1).whole && seen.line.startsWith(lines.at(-1).text)) lines.at(-1).text = seen.line;
          else lines.push({ text: seen.line, turn: seen.turns, atMs: total(), whole: false });
        }
        if (seen.mode === 'main') {
          const item = seen.commands.findIndex((label) => /^ITEM/.test(label.replace(/^\W+/, '')) && !/ 0$/.test(label));
          const roster = seen.commands.findIndex((label) => /^(POK|TEAM)/.test(label.replace(/^\W+/, '')));
          slept ||= seen.asleep;
          confused ||= seen.confused;
          if ((seen.asleep || seen.confused || seen.resting) && args.includes('--shoot-answer') && !shot.has('answer')) await shoot('answer');
          const other = seen.team.find((each) => each.able && !each.asleep && each.name !== seen.out)?.name ?? null;
          sending = answers && (seen.asleep || seen.confused || calledBack === other) ? other : null;
          calledBack = answers && seen.confused && sending ? seen.out : null;
          const thirsty = !oneButton && seen.hurt < (answers && seen.resting ? 0.7 : answers && seen.asleep ? 1 / 2 : 1 / 3) && item >= 0 && /[1-9]/.test(seen.commands[item]);
          await pick(sending && roster >= 0 ? roster : thirsty ? item : 0);
        } else if (seen.mode === 'moves') {
          if (args.includes('--shoot-moves') && !shot.has('moves')) await shoot('moves');
          if (seen.curled && args.includes('--shoot-answer') && !shot.has('answer')) await shoot('answer');
          const row = oneButton || (learns && !seen.curled) ? seen.first : Math.max(0, seen.best);
          chose(seen.moves[row]);
          await pick(row);
        } else if (seen.mode === 'party' && sending) {
          if (args.includes('--shoot-answer') && !shot.has('team')) await shoot('team');
          chose(sending);
          const row = seen.team.findIndex((each) => each.name === sending);
          sending = null;
          await pick(row);
        } else if (seen.mode === 'items') {
          chose('POTION');
          await pick(Math.max(0, seen.commands.findIndex((label) => /POTION/.test(label))));
        } else if (seen.mode !== 'events' && seen.mode !== 'finished' && seen.mode !== 'starting') {
          await pick(seen.cursor);
        } else if (seen.line && !seen.whole) {
          await watch('typing');
        } else if (seen.line) {
          if (lines.length > 0) lines.at(-1).whole = true;
          for (const [index, said] of words.entries()) {
            const why = index === 0 ? 'words' : `words-${index + 1}`;
            if (seen.line.includes(said) && !shot.has(why)) await shoot(why);
          }
          if (shootTurn > 0 && seen.turns >= shootTurn && !shot.has(`turn-${shootTurn}`)) await shoot(`turn-${shootTurn}`);
          // A line that shows no prompt asks for no tap: it is watched until it goes.
          if (!seen.asks) {
            await watch('watching');
            continue;
          }
          await step('reading', READ_MS);
          // A line that moves on by itself is not tapped after it has gone.
          const still = await look();
          if (!still.over && still.line === seen.line) await tap('reading');
        } else {
          await watch('watching');
        }
      }
      const seconds = Object.fromEntries(Object.entries(spent).map(([kind, ms]) => [kind, Number((ms / 1000).toFixed(1))]));
      const result = { trainer: name, foes, against: [`${partner || starter} ${level}`, ...team.map((each) => each.join(' '))].join(', '), round: round + 1, outcome: last.outcome, turns: last.turns, taps, buttons: Object.keys(presses).length, presses, slept, confused, seconds: Number((total() / 1000).toFixed(1)), ...seconds, lines: lines.length };
      results.push(result);
      console.log(JSON.stringify(result));
      if (args.includes('--lines')) for (const line of lines) console.log(`   ${String(line.turn).padStart(3)} ${(line.atMs / 1000).toFixed(1).padStart(6)}s  ${line.text}`);
      result.said = lines.map(({ text, turn, atMs }) => ({ turn, atMs, text }));
    }
  }
  writeFileSync(join(out, `${deviceName}.json`), `${JSON.stringify(results, null, 1)}\n`);
} finally {
  await browser.close();
}
