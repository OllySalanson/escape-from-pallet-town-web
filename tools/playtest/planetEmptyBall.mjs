// TEAM PLANET reaching for the MEOWTH that lives with the player now
// (`src/game/world/planetEmptyBall.ts`), and the night it was caught on.
//
//   node tools/playtest/planetEmptyBall.mjs <pixels build url> <out dir>
//        [--cat=along|leads|home] [--night] [--way=met|speak|walk-on] [--seed=7] [--level=12]
//        [--window=1280x720 | --phone=portrait|small] [--every=100] [--still] [--logic] [--before]
//
// BROCK'S CRATE's raid, with a MEOWTH in the pack, at the head of the team or
// left at home. The player walks into their look and lets go of the keys: no
// fight may begin, nothing may wait for a press, all of it must be over inside
// eight seconds, and the crate must be there to pick up. `speak` walks up to
// their elbow and says yes to the fight instead; `walk-on` never stops walking.
// `--night` is mission 2 instead: the MEOWTH on the key is caught with a ball,
// and what is said on the way back is printed. A picture every `--every` ms.
// `--before` plays a build from before it, where they send out that same MEOWTH, and asks nothing.
import { GAME, sceneIs } from './deploy.mjs';
import { KEY, STEP, planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid } = planetArgs('planetEmptyBall.mjs <pixels build url> <out dir> [--cat=along|leads|home] [--night] [--way=met|speak|walk-on] [--seed=7] [--level=12] [--window=WxH | --phone=portrait|small] [--every=100] [--still] [--logic] [--before]');
const cat = option('cat') ?? 'along';
const way = option('way') ?? 'met';
const every = Number(option('every') ?? '100');
const theirs = 'meowth:9';
const failures = [];
const out = await planetRaid({
  ...raid,
  level: Number(option('level') ?? '12'),
  seed: option('seed') ?? '7',
  owned: [16],
  mission: flag('night') ? 2 : 4,
  // A ball is a throw of the dice, and three of them were not enough of one.
  ...(flag('night') ? { supplies: ['great-ball:6'] } : cat === 'home' ? { resting: [theirs] } : { team: [theirs], ...(cat === 'leads' ? { lead: 'Meowth' } : {}) }),
});
const { page, goal, wait, press, until, world, battle, shoot, look, hold, readOn, fight, walkTo, close } = out;
const film = async (name, ms, each = async () => {}) => {
  for (let at = 0; at <= ms; at += every) {
    await shoot(`${name}-${String(at).padStart(5, '0')}`);
    if ((await each(at)) === 'over') return;
    await wait(every);
  }
};
try {
  if (flag('night')) {
    let now = await look(goal);
    for (let guard = 0; guard < 4000 && !now.fight; guard += 1) {
      if (now.box) await readOn();
      else await hold(now.way ?? null);
      await wait(50);
      now = await look(goal);
    }
    await hold(null);
    await until(`${sceneIs('battle')} && Boolean(${GAME}.scene.getScene('battle').state)`, 'the MEOWTH');
    let said = '';
    for (let guard = 0; guard < 1200 && (await page.evaluate(sceneIs('battle'))); guard += 1) {
      const at = await battle(`({ mode: b.mode, text: b.dialog.visible ? b.dialog.shownText ?? '' : '', whole: b.dialog.isCurrentMessageComplete !== false, on: b.commandTexts[b.selectedCommand]?.text ?? '' })`);
      if (at.whole && at.text && at.text !== said) console.log(`  ${(said = at.text).replaceAll('\n', ' ')}`);
      if (at.mode === 'nickname') await press('ArrowDown');
      if (at.mode === 'main' && !at.on.includes('BALL')) await press('ArrowRight');
      else await press('Space');
      await wait(110);
    }
    await until(`${sceneIs('world')} && ${GAME}.scene.getScene('world').dialogBox?.visible === true`, 'what is said on the way back');
    await wait(1800);
    const line = await world('b.dialogBox.shownText');
    await shoot('the-night');
    console.log(`on the way back: ${line}`);
    if (!flag('before') && !/MEOWTH's yours!/.test(line.replaceAll('\n', ' '))) failures.push(`somebody who caught it was told: ${line}`);
  } else {
    const pair = await world(`(() => { const at = b.trainersForCurrentMap().find((each) => each.trainer.id.startsWith('planet-')); return at ? { stands: [at.position, at.alongside.position], facing: at.facing } : null; })()`);
    if (!pair) throw new Error('nobody stands in the way on this seed: try another');
    if (!flag('before') && (await world('Boolean(b.planetCat)'))) failures.push('their MEOWTH is at the crate, and it lives with the player');
    const reaching = () => world('Boolean(b.planetBall)');
    if (way === 'speak') {
      const [{ x, y }] = pair.stands;
      const [dx, dy] = STEP[pair.facing];
      const elbow = await world(`${JSON.stringify([{ x: x + dy, y: y + dx }, { x: x - dy, y: y - dx }, { x: x - dx, y: y - dy }])}.find((tile) => !b.isBlocked(tile))`);
      const looks = pair.stands.flatMap((stand) => [1, 2, 3].map((far) => `${stand.x + dx * far},${stand.y + dy * far}`));
      await walkTo(elbow, { keepOff: [...looks, `${goal.x},${goal.y}`] });
      await press(KEY[Object.keys(STEP).find((name) => elbow.x + STEP[name][0] === x && elbow.y + STEP[name][1] === y)]);
      await wait(200);
      await press('Space');
      await wait(900);
      await shoot('spoken-to');
      await press('ArrowUp');
      await wait(100);
      await press('Space');
      await wait(100);
    } else {
      const infront = { x: pair.stands[0].x + STEP[pair.facing][0] * 3, y: pair.stands[0].y + STEP[pair.facing][1] * 3 };
      let now = await look(infront);
      for (let guard = 0; guard < 4000 && !(now.scene && now.away < 6); guard += 1) {
        if (now.fight) await fight(false, false);
        if (now.box) await readOn();
        else await hold(now.fight ? null : (now.way ?? null));
        await wait(50);
        now = await look(infront);
      }
      await hold(null);
      for (let ms = 0; ms < 4000 && !(await reaching()); ms += every) {
        await shoot(`a-coming-${String(ms).padStart(5, '0')}`);
        await wait(every);
      }
    }
    if (flag('before')) {
      await film('b-fight', 12000, async (at) => {
        if (at % 1200 === 1100) await press('Space');
      });
    } else {
      if (!(await reaching())) throw new Error('they never reached for it');
      let over;
      if (way === 'walk-on') await walkTo(goal);
      await film('b-ball', 8000, async (at) => {
        over ??= (await world('!b.planetBall && !b.planet')) ? at : undefined;
        if (await page.evaluate(sceneIs('battle'))) throw new Error('a fight began');
        if (await world('b.dialogBox.visible && !b.collectedLootIds.has("errand-brocks-crate")')) failures.push('a box came up to be read');
        return over !== undefined && at >= over + 500 ? 'over' : undefined;
      });
      console.log(over === undefined ? 'still at it after eight seconds' : `over, with nothing pressed, after ${over}ms`);
      if (over === undefined) failures.push('they were still at it after eight seconds');
      if (await world('b.trainersForCurrentMap().some((each) => each.trainer.id.startsWith("planet-"))')) failures.push('they can still be fought');
      if (way !== 'walk-on') await walkTo(goal);
      await wait(300);
      await shoot('c-had');
      await readOn();
      const had = await world('[...b.collectedLootIds]');
      if (!had.includes('errand-brocks-crate')) failures.push(`the crate was not picked up: ${had.join(', ')}`);
      console.log(`picked up: ${had.join(', ')}`);
    }
  }
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${[...new Set(failures)].join('\n')}`);
  process.exitCode = 1;
}
