// A mission's thing found and held up, for the ones with somebody or something in front of
// them: said and held as the raid says it, where the raid begins. `HOME_ALREADY=11` is the
// twelfth mission's, `THING=champion-belt` which it is.
const HOME = Number(process.env.HOME_ALREADY ?? 11);
const { THING = 'champion-belt' } = process.env;

export default async ({ page, deploy, world, press, wait, film }) => {
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'crypto.getRandomValues = (into) => into.fill(7);' });
  await deploy({ raids: HOME + 2, missions: HOME, level: 9 + HOME, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(900);
  const said = await world(`(() => {
    const lines = w.errandThingFound('${THING}', null, ${THING === 'champion-belt'});
    if (lines) w.dialogBox.showMessages([lines[0]]);
    return lines;
  })()`);
  if (!said) throw new Error(`thingInHand: nobody is waiting for ${THING}`);
  await film(3600, { 3000: 'Space' });
};
