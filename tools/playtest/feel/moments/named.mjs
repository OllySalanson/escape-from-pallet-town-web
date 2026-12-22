// The one you caught is given a name: from the question, through the typing, to the map.
// `WILD=snorlax:14` who, `NAME=BISCUIT` what, `BACK=1` takes a letter back on the way, `BLANK=1` leaves it blank,
// and `SKIPS=1` presses on the moment it is named.
const { WILD = 'pidgey:3', NAME = 'BISCUIT', PARTNER = 'Charmander' } = process.env;
const [BACK, BLANK, SKIPS] = [process.env.BACK, process.env.BLANK, process.env.SKIPS].map((each) => each === '1');
const LETTER_MS = 120;

export default async ({ page, deploy, fight, battle, film, GAME }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: PARTNER, stash: ['poke-ball:5'], pack: ['poke-ball:5'] });
  const [speciesId, level] = WILD.split(':');
  await fight({ speciesId, level: Number(level) }, 0);
  await battle(`(() => { b.throwBall(0); return 1; })()`);
  // Filmed from the last wobble, or what the catch has moving runs on the wall's clock and is late for its own naming.
  for (let guard = 0; guard < 900 && !(await battle('b.lastWobble !== undefined')); guard += 1) await page.evaluate(`${GAME}.stepFrames(1, 15)`);
  await film(2400, {});
  for (let guard = 0; guard < 8 && (await battle('b.mode')) !== 'nickname'; guard += 1) await film(300, { 0: 'Space' });
  await film(900, {});
  if ((await battle('b.mode')) !== 'nickname') throw new Error('named: never asked for a name');
  const keys = { 210: 'ArrowLeft', 420: 'Space' };
  let at = 1500;
  if (!BLANK) {
    for (const letter of NAME) {
      keys[at] = () => page.send('Input.insertText', { text: letter });
      at += LETTER_MS;
    }
    if (BACK) {
      keys[at + 210] = 'Backspace';
      keys[at + 420] = () => page.send('Input.insertText', { text: NAME.at(-1) });
      at += 480;
    }
  }
  keys[at + 390] = 'Enter';
  if (SKIPS) keys[at + 480] = 'Space';
  await film(at + 390 + 1100, keys);
};
