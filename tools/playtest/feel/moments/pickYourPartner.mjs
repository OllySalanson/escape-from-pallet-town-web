// Choosing a partner at the rail. By default somebody who looks: up the runner to
// CHARMANDER, along to SQUIRTLE, back to BULBASAUR, a while with each, and then the one
// they like. `STRAIGHT=1` is somebody who runs up to the first ball there and taps OK
// until they are on their way. `BY=thumb` picks by touching whoever it is.
// `WHO=<charmander|squirtle|bulbasaur>` is who they take, `LOOKS=<ms>` how long they look
// at each. Works in a build from before the balls opened, and says how long each took.
const COLUMNS = { bulbasaur: 34, charmander: 35, squirtle: 36 };
const { WHO = 'squirtle', LOOKS = '3600', STRAIGHT, BY } = process.env;
const LONGEST_MS = 25_000;

export default async ({ page, GAME, film, sceneIs, wait, until, press }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await wait(1500);
  await press('Space');
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return ${GAME}.scene.isActive('base') && b.ready && !b.opening && !b.leaving; })()`, 'the rail');
  for (let guard = 0; guard < 40 && (await base('b.dialogBox.visible')); guard += 1) await press('Space', 300);

  let at = 0;
  const run = async (ms, keys) => {
    await film(ms, keys);
    at += ms;
  };
  /** Holds a way until the player is on the last step to where they were going. */
  const going = '(b.targetTile ?? b.currentTile)';
  const walk = async (key, there) => {
    await page.keyDown(key);
    for (let guard = 0; guard < 60 && !(await base(there)); guard += 1) await run(30);
    await page.keyUp(key);
    for (let guard = 0; guard < 20 && (await base('b.targetTile !== null')); guard += 1) await run(30);
  };
  /** A thumb on this spot of the hall. */
  const touch = async (x, y) => {
    const spot = await base(`(() => { const box = b.game.canvas.getBoundingClientRect(); const zoom = box.width / b.scale.width; const c = b.cameras.main; return { x: box.left + (${x} - c.worldView.left) * zoom, y: box.top + (${y} - c.worldView.top) * zoom }; })()`);
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [spot] });
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const out = () => base('b.railPartners ? b.railPartners.out : (b.starterPreview?.shown?.id ?? null)');

  await run(STRAIGHT ? 30 : 600);
  const set = at;
  await walk('ArrowUp', `${going}.y <= 53`);
  if (!STRAIGHT) {
    await run(Number(LOOKS));
    console.log(`up the runner, out is ${await out()}`);
    for (const [key, who] of [['ArrowRight', 'squirtle'], ['ArrowLeft', 'charmander'], ['ArrowLeft', 'bulbasaur']]) {
      await walk(key, `${going}.x === ${COLUMNS[who]}`);
      await run(who === 'charmander' ? 420 : Number(LOOKS));
      console.log(`along to ${who}, out is ${await out()}`);
    }
    if (BY !== 'thumb') {
      for (let guard = 0; guard < 4 && (await base('b.currentTile.x')) !== COLUMNS[WHO]; guard += 1) {
        await walk((await base('b.currentTile.x')) < COLUMNS[WHO] ? 'ArrowRight' : 'ArrowLeft', `${going}.x === ${COLUMNS[WHO]}`);
      }
    }
  }
  const who = STRAIGHT ? 'charmander' : WHO;
  if (BY === 'thumb') {
    // Between the ball and the floor under it, as a thumb lands.
    await touch(COLUMNS[who] * 16 + 8, 52 * 16 + 18);
    for (let guard = 0; guard < 60 && !(await base('Boolean(b.boxQuestion)')); guard += 1) await run(30);
  } else {
    await run(30, { 0: 'Space' });
  }
  if ((await base('b.askedBall')) !== who) throw new Error(`pickYourPartner: asked for ${await base('b.askedBall')}, not ${who}`);
  const asked = at;
  if (!STRAIGHT) await run(1200);
  let [yes, line, free, since] = [null, null, null, 0];
  while (at < set + 60_000 && free === null && (yes === null || at < yes + LONGEST_MS)) {
    const seen = await base('({ chosen: !b.choosing, up: b.ready && b.dialogBox?.visible === true, free: !b.choosing && b.ready && b.mayWalkOnATap() })');
    if (seen.chosen && yes === null) yes = at;
    if (seen.chosen && seen.up && line === null) line = at;
    if (line !== null && seen.free) free = at;
    since += 30;
    // Somebody who taps OK as fast as a person does, or who reads each line for a second first.
    const taps = free === null && since >= (STRAIGHT ? 180 : yes === null ? 300 : 1100) && (yes === null || seen.up);
    if (taps) since = 0;
    await run(30, taps ? { 0: 'Space' } : {});
  }
  if (free === null) throw new Error('pickYourPartner: never on their way');
  await page.keyDown('ArrowUp');
  for (let guard = 0; guard < 30 && !(await base('b.targetTile !== null')); guard += 1) await run(30);
  await page.keyUp('ArrowUp');
  const stepped = at;
  await run(900);
  console.log(`${who}, ${STRAIGHT ? 'straight there, tapping OK' : 'having looked at all three'}${BY === 'thumb' ? ', by thumb' : ''}: setting off to the question ${asked - set}ms, YES to its line ${line - yes}ms, YES to walking ${free - yes}ms, setting off to the first step ${stepped - set}ms`);
};
