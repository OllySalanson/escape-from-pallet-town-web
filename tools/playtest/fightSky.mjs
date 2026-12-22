// The step from the valley into a fight, for the sky over both: it should be the
// same evening on either side of it (`openedToTheSky` in
// `src/game/scenes/battleBackdrop.ts`; `docs/screens/fight-sky/`).
//
//   TZ=<zone> node tools/playtest/fightSky.mjs <pixels build url> <dir> [--window=WxH | --phone=portrait|small] [--foes=pidgey,shellder,gastly,charmander] [--double] [--film] [--live] [--seed=4]
//
// The hour is the player's own clock, so it is the page's time zone: `TZ` names
// one. `valley.png` is the raid the moment before, `fight-<foe>.png` the commands
// of a fight there with each of `--foes`, `moves.png` its moves, `double.png` two
// against two. `--film` keeps a picture every 50 ms from the valley to the
// commands (`film-00000.png`...). `--live` says what
// drawing the field cost. It says what the raid's hour was and fails if the fight's is another.
import { GAME, sceneIs } from './deploy.mjs';
import { planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid: options } = planetArgs('fightSky.mjs <pixels build url> <dir> [--window=WxH | --phone=portrait|small] [--foes=a,b] [--double] [--film] [--live]');
const foes = (option('foes') ?? 'pidgey,shellder,gastly,charmander').split(',');
const raid = await planetRaid({ ...options, mission: 3, owned: [16] });
const { page, press, until, wait, world, battle, shoot, readOn } = raid;
const FIGHT = `${GAME}.scene.getScene('battle')`;

/** Reads the fight on to its commands, as a player does. */
const toTheCommands = async () => {
  await until(`${sceneIs('battle')} && Boolean(${FIGHT}.state)`, 'the fight');
  for (let guard = 0; guard < 200 && (await battle('b.mode')) !== 'main'; guard += 1) {
    await press('Space');
    await wait(120);
  }
  await wait(900);
};

try {
  await readOn();
  await wait(400);
  await shoot('valley');
  const clock = await world(`b.runSession.plan.conditions.hour`);
  console.log(`the raid's hour: ${clock}`);
  if (flag('live')) await page.evaluate(`{ const b = ${FIGHT}, real = b.drawBackdrop.bind(b); window.fieldCosts = []; b.drawBackdrop = () => { const from = performance.now(); real(); window.fieldCosts.push(+(performance.now() - from).toFixed(1)); }; }`);
  await world(`b.transitionToBattle({ wild: { speciesId: '${foes[0]}', level: 4, shiny: false }, teachingBattle: false })`);
  if (flag('film')) {
    for (let at = 0; at <= 5000; at += 50) {
      await shoot(`film-${String(at).padStart(5, '0')}`);
      await wait(50);
      // Somebody who reads at an ordinary pace.
      if (at > 1500 && at % 900 === 0) await press('Space');
    }
  }
  await toTheCommands();
  await shoot(`fight-${foes[0]}`);
  const sky = await battle(`(b.fight.wash ? (b.fight.wash.alpha > 0.3 ? 'night' : 'dusk') : 'day')`);
  console.log(`the fight's hour: ${sky}`);
  if (sky !== clock) throw new Error(`the valley is at ${clock} and the fight at ${sky}`);
  await press('Space');
  await wait(400);
  await shoot('moves');
  for (const foe of foes.slice(1)) {
    await page.evaluate(`${FIGHT}.scene.restart({ ...${FIGHT}.scene.settings.data, wild: { speciesId: '${foe}', level: 4, shiny: false } })`);
    await wait(200);
    await toTheCommands();
    await shoot(`fight-${foe}`);
  }
  if (flag('double')) {
    await page.evaluate(`(() => {
      const b = ${FIGHT}, one = b.state.enemy.pokemon, two = b.party.pokemon[0];
      const like = (of) => Object.assign(Object.create(Object.getPrototypeOf(of)), of);
      const { wild, ...rest } = b.scene.settings.data;
      rest.party.pokemon.push(like(two));
      b.scene.restart({ ...rest, trainer: { id: 'fight-sky', name: 'MISTY', party: [like(one), like(one)], defeatText: 'Hm.', unitCount: 2 } });
    })()`);
    await wait(200);
    await toTheCommands();
    await shoot('double');
  }
  if (flag('live')) console.log(`drawing the field took, in ms: ${await page.evaluate('window.fieldCosts.join(", ")')}`);
} finally {
  await raid.close();
}
