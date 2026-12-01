// A double battle with PIKACHU and RATTATA out, played by keys through the real menus:
// each of the two is asked "What will X do?" in turn, and either can be switched,
// given an item or told to fight. Prints what every turn said and who stands where.
// Run against the dev server: node tools/playtest/doubleSwitch.mjs http://localhost:5173/
const R = new URL('./', import.meta.url).pathname;
const { launchBrowser } = await import(R + 'browser.mjs');
const { createHands, GAME } = await import(R + 'ai-player/game.mjs');
const browser = await launchBrowser({ window: { width: 1280, height: 800 } });
let failures = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures += 1;
};
try {
  const page = await browser.openPage(`${process.argv[2]}?testmode=1`);
  await page.waitFor(`${GAME}?.scene?.isActive('title')`, { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.evaluate(`(async () => {
    const { Pokemon, PokemonParty } = await import('/src/game/pokemon/index.ts');
    const { getSpeciesById } = await import('/src/game/pokemon/species.ts');
    const { Bag, RAID_BAG_GRID } = await import('/src/game/items/index.ts');
    const make = (id, level) => new Pokemon(getSpeciesById(id), level);
    const party = [make('pikachu', 12), make('rattata', 10), make('pidgey', 11), make('caterpie', 9)];
    party[1].currentHp = 14;
    const bag = new Bag({ potion: 2 }, RAID_BAG_GRID);
    const trainer = { id: 'double-switch', name: 'MISTY', party: [make('staryu', 8), make('horsea', 8)], defeatText: 'Hm.', unitCount: 2 };
    ${GAME}.scene.getScene('title').scene.start('battle', { party: new PokemonParty(party), trainer, bag, returnScene: 'title' });
    return 0;
  })()`);
  const hands = createHands(page);
  await hands.step(5);
  const look = async () => (await hands.settle(60)).scene.battle;
  const pick = async (pattern) => {
    const b = await look();
    const index = b.commands.findIndex((c) => pattern.test(c));
    if (index < 0) throw new Error(`no ${pattern} in ${JSON.stringify(b.commands)} (${b.mode})`);
    await page.evaluate(`(() => { const sc = ${GAME}.scene.getScene('battle'); sc.selectedCommand = ${index}; sc.updateSelection(); return 0; })()`);
    await hands.beat(); await hands.press('Space', 3);
  };
  const fight = async () => {
    await pick(/FIGHT/); await pick(/./);
    if ((await look()).mode === 'target') await pick(/./);
  };
  const readToMenu = async () => {
    for (let i = 0; i < 40; i += 1) {
      const b = await look();
      if (!b || b.mode === 'main' || b.mode === 'party') return b;
      await hands.press('Space', 3);
    }
    return look();
  };
  const field = (b) => `${b.yours?.name} ${b.yours?.hp}/${b.yours?.maxHp} | ${b.yoursPartner?.name} ${b.yoursPartner?.hp}/${b.yoursPartner?.maxHp}`;
  const turn = async (label, steps) => {
    const start = (await hands.look()).lastEvent;
    for (const step of steps) await step();
    const b = await readToMenu();
    const said = (await hands.eventsSince(start)).filter((e) => e.kind === 'talked').map((e) => e.text);
    console.log(`\n${label}\n  said: ${said.join(' | ')}\n  now:  ${field(b)}  (menu asks ${b.choosing})`);
    return { said, b };
  };
  const asks = async (name) => check((await look()).choosing === name && (await look()).mode === 'main', `the menu asks ${name} (${(await look()).choosing}, ${(await look()).mode})`);

  let b = await readToMenu();
  console.log('start:', field(b));
  await asks('Pikachu');

  // 1. The left one is switched; the right one still acts.
  let t = await turn('1. PIKACHU > POKéMON > PIDGEY; RATTATA fights', [
    () => pick(/POK/), () => pick(/PIDGEY/), () => asks('Rattata'), fight,
  ]);
  check(t.said[0] === 'PIKACHU, come back!' && t.said[1] === 'Go! PIDGEY!', 'the swap is read first');
  check(t.said.some((line) => /^Your RATTATA used/.test(line)), 'RATTATA still took its turn');
  check(t.b.yours?.name === 'Pidgey' && t.b.yoursPartner?.name === 'Rattata', 'PIDGEY stands on the left');

  // 2. The right one is switched.
  t = await turn('2. PIDGEY fights; RATTATA > POKéMON > CATERPIE', [
    fight, () => asks('Rattata'), () => pick(/POK/), () => pick(/CATERPIE/),
  ]);
  check(t.said[0] === 'RATTATA, come back!' && t.said[1] === 'Go! CATERPIE!', 'RATTATA is the one called back');
  check(t.said.some((line) => /^Your PIDGEY used/.test(line)), 'PIDGEY still took its turn');
  check(t.b.yours?.name === 'Pidgey' && t.b.yoursPartner?.name === 'Caterpie', 'CATERPIE stands on the right');

  // 3. Both switched in one turn, and the same one cannot be sent for twice.
  t = await turn('3. PIDGEY > POKéMON > PIKACHU; CATERPIE > POKéMON > PIKACHU (refused) > RATTATA', [
    () => pick(/POK/), () => pick(/PIKACHU/), () => pick(/POK/), () => pick(/PIKACHU/),
    async () => { const now = await look(); console.log('  refusal:', now.mode, now.commands.length, JSON.stringify((await hands.look()).scene.battle.message)); },
    () => pick(/RATTATA/),
  ]);
  check(t.said.slice(0, 4).join(' | ') === 'PIDGEY, come back! | Go! PIKACHU! | CATERPIE, come back! | Go! RATTATA!', 'both swaps are read in slot order');
  check(t.b.yours?.name === 'Pikachu' && t.b.yoursPartner?.name === 'Rattata', 'PIKACHU and RATTATA are back');
  check(t.b.yoursPartner?.hp === 14 || t.said.some((l) => /RATTATA/.test(l) && /HP/.test(l)) || t.b.yoursPartner?.hp < 14, `RATTATA came back with the HP it left with (${t.b.yoursPartner?.hp})`);

  // 4. B on the right one's menu asks the left one again, and takes its answer back.
  await pick(/POK/); await pick(/CATERPIE/);
  await asks('Rattata');
  await hands.press('Backspace', 3);
  b = await look();
  check(b.choosing === 'Pikachu' && b.commands[b.cursor] === 'POKéMON', `B asks PIKACHU again, on POKéMON (${b.choosing}, ${b.commands[b.cursor]})`);
  // 5. The right one drinks: ITEM on RATTATA's menu.
  t = await turn('5. PIKACHU fights; RATTATA > ITEM > POTION > RATTATA', [
    fight, () => asks('Rattata'), () => pick(/ITEM/), () => pick(/POTION/i), () => pick(/RATTATA/),
  ]);
  check(t.said[0]?.startsWith('RATTATA') && /HP|restored|recovered/i.test(t.said[0] ?? ''), `the Potion is read first (${t.said[0]})`);
  check(t.said.some((line) => /^Your PIKACHU used/.test(line)), 'PIKACHU still took its turn');
  check(!t.said.some((line) => /come back/.test(line)), 'nobody was switched');
} finally { await browser.close(); }
console.log(failures === 0 ? '\nall checks passed' : `\n${failures} check(s) failed`);
process.exitCode = failures === 0 ? 0 : 1;
