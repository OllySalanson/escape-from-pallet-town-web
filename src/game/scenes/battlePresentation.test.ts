import { readFile } from 'node:fs/promises';
import { abilityRefusing, createBattleState } from '../pokemon/battle/battleEngine';
import { Pokemon } from '../pokemon/Pokemon';
import { ALL_SPECIES, getSpeciesById } from '../pokemon/species';
import { describe, expect, it } from 'vitest';
import { MAX_UPRIGHT_STAGE_HEIGHT } from '../display/stage';
import {
  EMBER,
  GROWL,
  POISON_POWDER,
  SUPERSONIC,
  TACKLE,
  THUNDER_WAVE,
  VINE_WHIP,
} from '../pokemon/moves';
import { PokemonType } from '../pokemon/PokemonType';
import { ENRAGE_GRACE_MS } from '../run/RunManager';
import { MOVE_CATALOGUE } from '../pokemon/moveCatalogue';
import type { PrimaryStatus, StatusName } from '../pokemon/battle/status';
import {
  battleOpeningMessages,
  itemLessonMessage,
  teachingBattleMessages,
  withdrawLine,
} from '../pokemon/battle/battleFlow';
import { ItemCategory, ITEM_DEFINITIONS } from '../items';
import { bakedGlyph } from '../ui/bakedGlyphs';
import { GAME_FONT } from '../ui/gameFont';
import { BIG_SPEECH, speechRow } from '../ui/speechBox';
import { TypewriterQueue } from '../ui/TypewriterQueue';
import { FRAME_DEPTH } from '../ui/uiPalette';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH, MAX_STAGE_HEIGHT, MAX_STAGE_WIDTH } from '../display/stage';
import { FOE_PLATFORM, SINGLE_FOE_PLATFORM, SINGLE_PLAYER_PLATFORM } from './battleBackdrop';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import {
  BATTLE_SCREEN_WIDTH,
  statusPlateLayout,
  combatantSpot,
  seatedSpriteY,
  STATUS_TAG_GAP,
  statusTagSeat,
  MAKE_ROOM_PAGE,
  makeRoomPageNote,
  ROW_LIST_PAGE,
  rowListPageNote,
  MOVE_COMMAND_HEIGHT,
  formatPackRoomRow,
  packRoomRowForm,
  makeRoomPromptLayout,
  makeRoomRowLayout,
  packRoomBriefly,
  packRoomPrompt,
  captionBySentence,
  combatPresentationSteps,
  describeMoveGuidance,
  eventToMessage,
  foeWordFor,
  formatMoveCommand,
  BATTLE_PANEL,
  PANEL_EDGE,
  battlePanelFrame,
  partySlotHealth,
  partyCards,
  partySlotLayout,
  partyStatusBadge,
  PARTY_SLOT,
  PARTY_SLOT_PARTS,
  levelLabel,
  mainCommandColumns,
  mainCommandLayout,
  partyPrompt,
  partyPromptLayout,
  partyRowLayout,
  moveCommandLayout,
  moveGuidanceLayout,
  HUNTER_FLEE_WARNING_SHARE,
  formatHunterFleeCommand,
  formatItemRow,
  itemTargetPrompt,
  captionWords,
  CAPTION_WORD_SPACE,
  fitCaption,
  describeBallGuidance,
  catchChanceLabel,
  formatWildEscapeCommand,
  shownStatusLabel,
  statusAfterLine,
  statusBeforeLines,
  DOUBLE_PLAYER_GROUND,
  battleCompositionOffset,
  whatWillLayout,
  battleDepth,
  FLAT_BATTLE,
  FIELD_RISE_MOST,
  PANEL_GROW_MOST,
  panelButton,
  rowButton,
  rowTextDrop,
  aboutToUseBriefly,
  BIG_BUTTON_INSET,
  bigMenuFit,
  bigPlateLayout,
  bigMoveLines,
  letLegendGoBriefly,
  nicknameBriefly,
  whatWillLine,
} from './battlePresentation';

const battleSceneSource = await readFile(new URL('./BattleScene.ts', import.meta.url), 'utf8');

describe('battle presentation', () => {
  it('keeps every move row and both guidance lines inside the command panel', () => {
    for (const [index, move] of [POISON_POWDER, SUPERSONIC, THUNDER_WAVE, GROWL].entries()) {
      const layout = moveCommandLayout(index);
      expect(formatMoveCommand({ base: move, pp: move.pp })).toBe(move.name.toUpperCase());
      expect(layout.x).toBeGreaterThanOrEqual(0);
      expect(layout.x + layout.width).toBeLessThanOrEqual(BATTLE_SCREEN_WIDTH);
      expect(layout.y).toBeGreaterThanOrEqual(0);
      expect(layout.y + layout.height).toBeLessThanOrEqual(MOVE_COMMAND_HEIGHT);
    }

    // And all of it inside the panel's four-pixel frame.
    for (let index = 0; index < 4; index += 1) {
      expect(moveCommandLayout(index).y).toBeGreaterThanOrEqual(4);
    }
    expect(moveGuidanceLayout(1).y + moveGuidanceLayout(1).height).toBeLessThanOrEqual(MOVE_COMMAND_HEIGHT - 4);
    const lastMoveRow = moveCommandLayout(3);
    for (const line of [0, 1]) {
      const layout = moveGuidanceLayout(line);
      expect(layout.y).toBeGreaterThanOrEqual(lastMoveRow.y + lastMoveRow.height);
      expect(layout.x).toBeGreaterThanOrEqual(0);
      expect(layout.x + layout.width).toBeLessThanOrEqual(BATTLE_SCREEN_WIDTH);
      expect(layout.y + layout.height).toBeLessThanOrEqual(MOVE_COMMAND_HEIGHT);
    }
  });

  it('keeps the main commands and a full party inside the panel, clear of its border', () => {
    const inside = ({ x, y }: { x: number; y: number }, height: number): void => {
      expect(x).toBeGreaterThanOrEqual(BATTLE_PANEL.x + 8);
      expect(x).toBeLessThan(BATTLE_PANEL.x + BATTLE_PANEL.width);
      expect(y).toBeGreaterThanOrEqual(4);
      expect(y + height).toBeLessThanOrEqual(BATTLE_PANEL.height - 4);
    };
    for (const count of [3, 4, 5]) {
      expect(Math.ceil(count / mainCommandColumns(count))).toBeLessThanOrEqual(2);
      for (let index = 0; index < count; index += 1) {
        inside(mainCommandLayout(index, count), 16);
      }
    }
    expect(partyPromptLayout.y + 11).toBeLessThanOrEqual(partyRowLayout(0).y);
    for (let index = 0; index < 6; index += 1) {
      inside(partyRowLayout(index), 11);
    }
    // The player's own HP plate ends at 162: the list that picks a Potion's
    // target may not reach up over the number it is being chosen by.
    expect(BATTLE_PANEL.y).toBeGreaterThan(162);
  });

  it('writes a level so it cannot be read as a digit, and names every combatant one way', () => {
    expect(levelLabel(6)).toBe('Lv 6');
    expect(eventToMessage({ type: 'fainted', user: 'enemy', name: 'Pidgey' })).toBe(
      'Foe PIDGEY fainted!',
    );
    expect(
      eventToMessage({
        type: 'status-applied',
        user: 'player',
        name: 'Squirtle',
        status: 'confusion',
      }),
    ).toBe('Your SQUIRTLE became confused!');
  });

  it("opens a party screen of six slots over the field, as FireRed's (the cynic's row 8)", () => {
    // Two abreast, three deep, every slot inside the screen and above the panel, none over another.
    const slots = Array.from({ length: 6 }, (_, index) => ({ ...partySlotLayout(index), ...PARTY_SLOT }));
    for (const slot of slots) {
      expect(slot.x).toBeGreaterThanOrEqual(0);
      expect(slot.x + slot.width).toBeLessThanOrEqual(BATTLE_SCREEN_WIDTH);
      expect(slot.y).toBeGreaterThanOrEqual(0);
      expect(slot.y + slot.height).toBeLessThanOrEqual(BATTLE_PANEL.y);
    }
    slots.forEach((a, i) => slots.slice(i + 1).forEach((b) => {
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart).toBe(true);
    }));
    // Its parts stand inside its four-pixel frame: the icon (32 square, by its middle), three lines of 13.
    const { icon, name, level, bar, status, health } = PARTY_SLOT_PARTS;
    expect(icon.x - 16).toBeGreaterThanOrEqual(FRAME_DEPTH);
    expect(icon.y + 16).toBeLessThanOrEqual(PARTY_SLOT.height - 1);
    expect(name.x).toBeGreaterThan(icon.x + 16);
    for (const y of [name.y, level.y, status.y, health.y]) expect(y + 13).toBeLessThanOrEqual(PARTY_SLOT.height - FRAME_DEPTH);
    expect(bar.x + bar.width).toBeLessThanOrEqual(PARTY_SLOT.width - FRAME_DEPTH);
    expect(health.right).toBeLessThanOrEqual(PARTY_SLOT.width - FRAME_DEPTH);
  });

  it("says a slot's health in numbers, and its status as FireRed's badge", () => {
    expect(partySlotHealth({ currentHp: 5, maxHp: 67 })).toBe('5/67');
    expect(partyStatusBadge({ isFainted: false })).toBeNull();
    expect(partyStatusBadge({ isFainted: true, primaryStatus: 'poison' })?.label).toBe('FNT');
    expect(partyStatusBadge({ isFainted: false, primaryStatus: 'poison' })?.label).toBe('PSN');
    expect(partyStatusBadge({ isFainted: false, primaryStatus: 'paralysis' })?.label).toBe('PAR');
    // Each status its own colour.
    const fills = (['poison', 'burn', 'paralysis', 'sleep', 'freeze'] as never[]).map((status) => partyStatusBadge({ isFainted: false, primaryStatus: status })?.fill);
    expect(new Set(fills).size).toBe(5);
  });

  it("calls a wild Pokemon Wild and a trainer's Foe, as the banner over its plate does", () => {
    const wild = foeWordFor({ trainer: false });
    const trainer = foeWordFor({ trainer: true });
    expect(
      eventToMessage({ type: 'used-move', user: 'enemy', name: 'Rattata', move: 'Tackle' }, wild),
    ).toBe('Wild RATTATA used TACKLE!');
    expect(
      eventToMessage(
        { type: 'stat-stage-changed', user: 'enemy', name: 'Rattata', stat: 'attack', stages: -1 },
        wild,
      ),
    ).toBe("Wild RATTATA's ATTACK fell!");
    expect(eventToMessage({ type: 'fainted', user: 'enemy', name: 'Pidgey' }, trainer)).toBe(
      'Foe PIDGEY fainted!',
    );
    // The player's own side is Your whoever they are fighting.
    expect(eventToMessage({ type: 'fainted', user: 'player', name: 'Squirtle' }, wild)).toBe(
      'Your SQUIRTLE fainted!',
    );
  });

  it('names the key that cancels, and says a refusal on the prompt line beside the list', () => {
    expect(partyPrompt({ forced: false, refusal: '' })).toEqual(['Choose a POKéMON  [ESC] cancel']);
    expect(partyPrompt({ forced: true, refusal: '' })).toEqual(['Choose a POKéMON!']);
    expect(partyPrompt({ item: { displayName: 'Potion' }, forced: false, refusal: '' })).toEqual([
      'Use POTION on whom?  [ESC] cancel',
    ]);
    // A refusal keeps the way back, so "already out" with one Pokemon in the
    // party is never a dead end (playtest 47); too long for it, it says the
    // refusal alone. A forced replacement has no way back to name.
    expect(partyPrompt({ forced: false, refusal: 'CHARMANDER is already in battle!' })).toEqual([
      'CHARMANDER is already in battle!  [ESC] cancel',
      'CHARMANDER is already in battle!',
    ]);
    expect(partyPrompt({ forced: true, refusal: 'PIDGEY has no energy left to battle!' })).toEqual([
      'PIDGEY has no energy left to battle!',
    ]);
  });

  it('marks a move with no PP left as unusable in its own label', () => {
    expect(formatMoveCommand({ base: TACKLE, pp: 0 })).toBe('TACKLE --');
  });

  it('states power, category and the matchup for a damaging move', () => {
    expect(
      describeMoveGuidance({ base: EMBER, pp: 25 }, {
        name: 'Bulbasaur',
        types: [PokemonType.Grass, PokemonType.Poison],
      }),
    ).toEqual({
      summary: 'FIRE · POWER 40 · PP 25/25',
      matchup: 'vs BULBASAUR: SUPER EFFECTIVE',
      tone: 'good',
      effectiveness: 2,
    });
  });

  it("warns when the attacker's own signature move is resisted", () => {
    const guidance = describeMoveGuidance(
      { base: VINE_WHIP, pp: 20 },
      {
        name: 'Bulbasaur',
        types: [PokemonType.Grass, PokemonType.Poison],
      },
    );

    expect(guidance.matchup).toBe('vs BULBASAUR: NOT VERY EFFECTIVE');
    expect(guidance.tone).toBe('bad');
  });

  it('says nothing of a hit that is neither super nor not very effective, as FireRed says nothing of it', () => {
    const guidance = describeMoveGuidance(
      { base: TACKLE, pp: 18 },
      {
        name: 'Pidgey',
        types: [PokemonType.Normal, PokemonType.Flying],
      },
    );

    expect(guidance.summary).toBe('NORMAL · POWER 35 · PP 18/35');
    // "vs PIDGEY: NORMAL DAMAGE" under a NORMAL move read as its type twice.
    expect(guidance.matchup).toBe('');
    expect(guidance.tone).toBe('neutral');
    expect(guidance.effectiveness).toBe(1);
  });

  it("says nothing of what a status move does in the fight, as FireRed's fight does not", () => {
    const guidance = describeMoveGuidance({ base: SUPERSONIC, pp: 20 }, {
      name: 'Pidgey',
      types: [PokemonType.Normal, PokemonType.Flying],
    });

    expect(guidance.summary).toBe('NORMAL · NO DAMAGE · PP 20/20');
    expect(guidance.matchup).toBe('');
    // What it does is the summary's to say, in FireRed's own words.
    expect(SUPERSONIC.description).toBe('The user generates odd sound waves. It may confuse the foe.');
  });

  it("says a move the foe's ability refuses has no effect, whatever the type chart says", () => {
    // Mud Shot read "SUPER EFFECTIVE x2" on a Levitate Koffing, and the log
    // then said Levitate made it miss (veteran playtest, 20 Nov 2026).
    const koffing = createBattleState(new Pokemon(getSpeciesById('kabutops')!, 30), new Pokemon(getSpeciesById('koffing')!, 20));
    const mudShot = MOVE_CATALOGUE['mud-shot'];
    const guidance = describeMoveGuidance({ base: mudShot, pp: 15 }, {
      name: 'Koffing',
      types: [PokemonType.Poison],
      refusedBy: abilityRefusing(koffing.enemy, mudShot),
    });

    expect(guidance.matchup).toBe('vs KOFFING: NO EFFECT (LEVITATE)');
    expect(guidance.tone).toBe('none');
    expect(abilityRefusing(koffing.enemy, MOVE_CATALOGUE['tackle'])).toBeUndefined();
  });

  it('opens the teaching fight with Oak cheering, and never reads the move panel out', () => {
    const messages = teachingBattleMessages('Squirtle', 'Pidgey');

    expect(messages).toEqual(['Wild PIDGEY appeared!', "OAK: Go on, SQUIRTLE! Show it what you've got!"]);
    expect(messages.join(' ')).not.toMatch(/POWER|matchup|stronger/);
    // The battle dialogue frame fits two lines of about 34 characters.
    expect(Math.max(...messages.map((message) => message.length))).toBeLessThanOrEqual(68);
  });

  it('teaches HEAL only to a Pokemon that is at half its HP or under, standing and carrying medicine', () => {
    const hurt = { currentHp: 8, maxHp: 19, fightGoesOn: true, medicine: 'Super Potion' };
    // A scratch is no time to drink a Potion: 15 of 18 was told to, and forgot by the time it mattered.
    expect(itemLessonMessage({ ...hurt, currentHp: 15, maxHp: 18 })).toBeNull();
    expect(itemLessonMessage({ ...hurt, currentHp: 10, maxHp: 19 })).toBeNull();
    expect(itemLessonMessage({ ...hurt, currentHp: 9, maxHp: 18 })).not.toBeNull();
    expect(itemLessonMessage(hurt)).toBe('OAK: Hurt? HEAL gives it a SUPER POTION!');
    expect(itemLessonMessage({ ...hurt, medicine: 'Oran Berry' })).toBe('OAK: Hurt? HEAL gives it an ORAN BERRY!');
    expect(itemLessonMessage({ ...hurt, currentHp: 19 })).toBeNull();
    expect(itemLessonMessage({ ...hurt, currentHp: 0 })).toBeNull();
    expect(itemLessonMessage({ ...hurt, fightGoesOn: false })).toBeNull();
    expect(itemLessonMessage({ ...hurt, medicine: undefined })).toBeNull();
    // The battle dialogue frame fits two lines of about 34 characters.
    expect(itemLessonMessage(hurt)!.length).toBeLessThanOrEqual(68);
  });

  it("teaches ITEM in a trainer's fight, whose menu has no HEAL", () => {
    const hurt = { currentHp: 4, maxHp: 19, fightGoesOn: true, medicine: 'Potion' };
    expect(itemLessonMessage({ ...hurt, healOnTheMenu: true })).toBe('OAK: Hurt? HEAL gives it a POTION!');
    const line = itemLessonMessage({ ...hurt, healOnTheMenu: false });
    expect(line).toBe('OAK: Hurt? Open ITEM and give it a POTION!');
    expect(line).not.toContain('HEAL');
    expect(itemLessonMessage({ ...hurt, medicine: 'Super Potion', healOnTheMenu: false })!.length).toBeLessThanOrEqual(68);
  });

  it("says only FireRed's 'used MOVE!' for a hit, leaving the HP to the bar", () => {
    expect(
      eventToMessage({
        type: 'used-move',
        user: 'enemy',
        target: 'player',
        name: 'Bulbasaur',
        move: 'Vine Whip',
        damage: 18,
        isStab: true,
      }),
    ).toBe('Foe BULBASAUR used VINE WHIP!');
    expect(
      eventToMessage({
        type: 'used-move',
        user: 'player',
        target: 'enemy',
        name: 'Squirtle',
        move: 'Tackle',
        damage: 4,
      }),
    ).toBe('Your SQUIRTLE used TACKLE!');
    expect(eventToMessage({ type: 'effectiveness', multiplier: 2 })).toBe("It's super effective!");
  });

  it('leaves a move that dealt no damage without a misleading HP figure', () => {
    expect(
      eventToMessage({ type: 'used-move', user: 'player', name: 'Bulbasaur', move: 'Growl' }),
    ).toBe('Your BULBASAUR used GROWL!');
    expect(
      eventToMessage({
        type: 'used-move',
        user: 'player',
        target: 'enemy',
        name: 'Bulbasaur',
        move: 'Tackle',
        damage: 0,
      }),
    ).toBe('Your BULBASAUR used TACKLE!');
  });

  it('draws every state of the bottom panel in the one frame, with mouse and keyboard selection', () => {
    // The menu used to be its own navy, blue-bordered box, wider than the
    // dialogue it replaced, so the panel changed colour and size every turn.
    expect(battleSceneSource).not.toContain('0x111827');
    expect(battleSceneSource).not.toContain('0x93c5fd');
    expect(battleSceneSource).not.toContain('text.setBackgroundColor');
    expect(battleSceneSource).toContain(
      'drawFramedWindow(frame, this.panelFrame);',
    );
    expect(battleSceneSource).toContain('...battleSpeech(this.speechStage),');
    expect(battleSceneSource).toContain('.setInteractive({ useHandCursor: true })');
    expect(battleSceneSource).toContain(".on('pointerdown'");
  });

  it("opens a wild fight in FireRed's own words", () => {
    // pret's sText_WildPkmnAppeared and sText_TwoWildPkmnAppeared: no article.
    expect(battleOpeningMessages(undefined, ['Bulbasaur'], ['Zapdos'])).toEqual([
      'Wild ZAPDOS appeared!',
    ]);
    expect(battleOpeningMessages(undefined, ['Bulbasaur', 'Pidgey'], ['Oddish', 'Rattata'])).toEqual([
      'Wild ODDISH and RATTATA appeared!',
    ]);
  });

  it("says whose a Pokemon is when it is somebody's and nobody stands by it", () => {
    expect(battleOpeningMessages(undefined, ['Bulbasaur'], ['Meowth'], false, 'TEAM PLANET')).toEqual([
      "TEAM PLANET's MEOWTH appeared!",
    ]);
  });

  it("opens a trainer fight in FireRed's own words", () => {
    // pret's sText_Trainer1WantsToBattle.
    expect(battleOpeningMessages('LASS ADA', ['Bulbasaur'], ['Pidgey'])[0]).toBe(
      'LASS ADA would like to battle!',
    );
  });

  it("sends a Pokemon out in FireRed's own words", () => {
    // pret's sText_GoPkmn and sText_GoTwoPkmn.
    expect(battleOpeningMessages('LASS ADA', ['Bulbasaur'], ['Pidgey']).at(-1)).toBe('Go! BULBASAUR!');
    expect(battleOpeningMessages('LASS ADA', ['Bulbasaur', 'Pidgey'], ['Rattata', 'Spearow']).at(-1)).toBe(
      'Go! BULBASAUR and PIDGEY!',
    );
  });

  it('says what a trainer who stood on the field sends out, single battle or not', () => {
    // FireRed's sText_Trainer1SentOutPkmn: the trainer's picture goes and the
    // Pokemon comes on this line, so it is said even with one foe.
    expect(battleOpeningMessages('BLUE', ['Charmander'], ['Eevee'], true)).toEqual([
      'BLUE would like to battle!',
      'BLUE sent out EEVEE!',
      'Go! CHARMANDER!',
    ]);
  });

  it("calls a Pokemon back in FireRed's own words", () => {
    // pret's sText_PkmnComeBack.
    expect(withdrawLine('Squirtle')).toBe('SQUIRTLE, come back!');
  });

  it('advances opening narration before presenting the actionable command menu', () => {
    const narration = new TypewriterQueue(
      battleOpeningMessages(undefined, ['Bulbasaur'], ['Pidgey']),
    );
    narration.skip();

    expect(narration.advance()).toBe(false);
    expect(narration.isDone).toBe(true);
    expect(battleSceneSource).toMatch(/if \(this\.state\.outcome === 'active'\) \{[\s\S]*this\.openTurnCommands\(\);/);
    expect(battleSceneSource).toMatch(
      /private openTurnCommands\(\): void \{[\s\S]*?this\.mode = 'main';[\s\S]*?this\.showCommands\(\);/,
    );
    expect(battleSceneSource).toContain("case 'choose-fight':");
    expect(battleSceneSource).toContain("this.mode = 'moves';");
  });

  it('keeps same-species two-sided damage events in actor and target order', () => {
    const steps = combatPresentationSteps([
      {
        type: 'used-move',
        user: 'player',
        target: 'enemy',
        name: 'Bulbasaur',
        move: 'Tackle',
        damage: 7,
      },
      {
        type: 'used-move',
        user: 'enemy',
        target: 'player',
        name: 'Bulbasaur',
        move: 'Tackle',
        damage: 5,
      },
    ]);

    expect(steps.map(({ actor, target, hpDelta }) => ({ actor, target, hpDelta }))).toEqual([
      { actor: 'player', target: 'enemy', hpDelta: 7 },
      { actor: 'enemy', target: 'player', hpDelta: 5 },
    ]);
  });

  it('attributes confusion self-damage only to the acting combatant', () => {
    expect(
      combatPresentationSteps([
        { type: 'confusion-self-hit', user: 'enemy', name: 'Bulbasaur', damage: 3 },
      ]),
    ).toMatchObject([{ actor: 'enemy', target: 'enemy', hpDelta: 3 }]);
  });

  it('moves the bar back up for a heal, a drain and an absorbing ability, and down for recoil', () => {
    // RECOVER healed a Kadabra to 64/64 and its plate still read 9/64 (scenario
    // loop, 23 Nov 2026): every event that changes HP has a bar to walk.
    expect(
      combatPresentationSteps([
        { type: 'healed', user: 'player', name: 'Kadabra', amount: 32 },
        { type: 'drained', user: 'enemy', slot: 0, name: 'Golbat', amount: 9, from: { user: 'player', name: 'Kadabra' } },
        { type: 'recoil', user: 'player', name: 'Kadabra', damage: 4 },
        { type: 'ability', user: 'enemy', name: 'Lapras', ability: 'WATER ABSORB', effect: 'absorbed', amount: 20, move: 'Water Gun' },
      ]).map(({ target, hpDelta }) => ({ target, hpDelta })),
    ).toEqual([
      { target: 'player', hpDelta: -32 },
      { target: 'enemy', hpDelta: -9 },
      { target: 'player', hpDelta: 4 },
      { target: 'enemy', hpDelta: -20 },
    ]);
    // An ability that absorbed a move and healed nobody moves no bar.
    expect(
      combatPresentationSteps([
        { type: 'ability', user: 'enemy', name: 'Lapras', ability: 'WATER ABSORB', effect: 'absorbed', amount: 0, move: 'Water Gun', absorbed: 'useless' },
      ])[0]?.hpDelta,
    ).toBe(0);
  });

  describe('the price of fleeing the hunter', () => {
    it('is the bare price while the clock can easily afford it', () => {
      expect(formatHunterFleeCommand(40_000, 240_000)).toBe('FLEE -40s');
      expect(formatHunterFleeCommand(40_000)).toBe('FLEE -40s');
    });

    it('carries the time left once the price is a large share of it', () => {
      expect(formatHunterFleeCommand(60_000, 84_000)).toBe('FLEE -60s OF 84s');
      expect(formatHunterFleeCommand(40_000, 40_000 / HUNTER_FLEE_WARNING_SHARE)).toBe(
        'FLEE -40s OF 80s',
      );
      expect(formatHunterFleeCommand(40_000, 40_000 / HUNTER_FLEE_WARNING_SHARE + 1_000)).toBe(
        'FLEE -40s',
      );
    });

    it('says what the escape does when it costs everything that is left', () => {
      expect(formatHunterFleeCommand(60_000, 60_000)).toBe('FLEE: CLOCK OUT');
      expect(formatHunterFleeCommand(60_000, 24_000)).toBe('FLEE: CLOCK OUT');
    });

    it('says the raid is lost when the price is past the clock and the fifteen seconds after it', () => {
      // 0:30 left: 0:40 runs the clock out and leaves five seconds of the enrage to get away in.
      expect(formatHunterFleeCommand(40_000, 30_000, ENRAGE_GRACE_MS)).toBe('FLEE: CLOCK OUT');
      // 0:25 left uses all fifteen, and the grace is over the moment it is used up.
      expect(formatHunterFleeCommand(40_000, 25_000, ENRAGE_GRACE_MS)).toBe('FLEE: RAID LOST');
      expect(formatHunterFleeCommand(40_000, 10_000, ENRAGE_GRACE_MS)).toBe('FLEE: RAID LOST');
      // Already ENRAGED, with ten seconds of it left.
      expect(formatHunterFleeCommand(40_000, 0, 10_000)).toBe('FLEE: RAID LOST');
      expect(formatHunterFleeCommand(40_000, 60_000, ENRAGE_GRACE_MS)).toBe('FLEE -40s OF 60s');
    });
  });
});

describe('what a status condition reads like', () => {
  // One noun cannot do all three jobs. These used to share a single label, which
  // gave "is poison!" and "is paralysis and can't move!" - fine for sleep and
  // wrong English for the other two. A burn or a paralysis now arrives on almost
  // any Fire or Electric move rather than only on the two that spelled it out,
  // so these lines are read far more often than they were.
  it('says what happened, not what the condition is called', () => {
    const applied = (status: StatusName): string =>
      eventToMessage({ type: 'status-applied', user: 'enemy', name: 'Pidgey', status });
    expect(applied('poison')).toBe('Foe PIDGEY was poisoned!');
    expect(applied('burn')).toBe('Foe PIDGEY was burned!');
    expect(applied('sleep')).toBe('Foe PIDGEY fell asleep!');
    expect(applied('freeze')).toBe('Foe PIDGEY was frozen solid!');
    expect(applied('confusion')).toBe('Foe PIDGEY became confused!');
  });

  it('says a thawed Pokemon was defrosted, in FireRed\'s own words', () => {
    // pret's sText_PkmnWasDefrosted / sText_PkmnWasDefrosted2: the same line for
    // a thaw on its own turn and for one a Fire hit brought on.
    const cured = (status: 'sleep' | 'freeze' | 'confusion'): string =>
      eventToMessage({ type: 'status-cured', user: 'enemy', name: 'Seel', status });
    expect(cured('freeze')).toBe('Foe SEEL was defrosted!');
    expect(cured('sleep')).toBe('Foe SEEL woke up!');
    expect(cured('confusion')).toBe('Foe SEEL snapped out of confusion!');
  });

  it('says why a turn was lost in the words of the condition that took it', () => {
    const held = (status: PrimaryStatus): string =>
      eventToMessage({ type: 'status-prevented', user: 'player', name: 'Squirtle', status });
    // pret's sText_PkmnFastAsleep ends on a full stop, not a shout.
    expect(held('sleep')).toBe('Your SQUIRTLE is fast asleep.');
    expect(held('freeze')).toBe('Your SQUIRTLE is frozen solid!');
  });

  it('says paralysis may stop a Pokemon moving when it lands, and that it did when it does, as FireRed does', () => {
    expect(
      eventToMessage({
        type: 'status-applied',
        user: 'enemy',
        name: 'Pidgey',
        status: 'paralysis',
      }),
    ).toBe('Foe PIDGEY is paralysed! It may be unable to move!');
    expect(
      eventToMessage({
        type: 'status-prevented',
        user: 'player',
        name: 'Squirtle',
        status: 'paralysis',
      }),
    ).toBe("Your SQUIRTLE is paralysed! It can't move!");
  });

  it('says a burn hurts a Pokemon as its own burn, and poison as poison, as FireRed does', () => {
    expect(
      eventToMessage({
        type: 'status-damage',
        user: 'player',
        name: 'Squirtle',
        status: 'burn',
        damage: 4,
      }),
    ).toBe('Your SQUIRTLE is hurt by its burn!');
    expect(
      eventToMessage({
        type: 'status-damage',
        user: 'enemy',
        name: 'Pidgey',
        status: 'poison',
        damage: 2,
      }),
    ).toBe('Foe PIDGEY is hurt by poison!');
  });

  it('says a confused Pokemon is confused, then that it hurt itself in its confusion, as FireRed does', () => {
    expect(eventToMessage({ type: 'confused', user: 'player', name: 'Squirtle' })).toBe(
      'Your SQUIRTLE is confused!',
    );
    expect(eventToMessage({ type: 'confused', user: 'enemy', name: 'Pidgey' }, 'Wild')).toBe(
      'Wild PIDGEY is confused!',
    );
    expect(
      eventToMessage({ type: 'confusion-self-hit', user: 'player', name: 'Squirtle', damage: 3 }),
    ).toBe('It hurt itself in its confusion!');
  });

  it('says a Pokemon that flinched simply flinched, as FireRed does', () => {
    expect(eventToMessage({ type: 'flinched', user: 'player', name: 'Charmander' })).toBe(
      'Your CHARMANDER flinched!',
    );
    expect(eventToMessage({ type: 'flinched', user: 'enemy', name: 'Rattata' }, 'Wild')).toBe(
      'Wild RATTATA flinched!',
    );
  });

  it('says a Pokemon hurt by its own move is hit with recoil, as FireRed does', () => {
    expect(eventToMessage({ type: 'recoil', user: 'player', name: 'Pikachu', damage: 6 })).toBe(
      'Your PIKACHU is hit with recoil!',
    );
    expect(
      eventToMessage({ type: 'recoil', user: 'enemy', name: 'Rattata', damage: 2 }, 'Wild'),
    ).toBe('Wild RATTATA is hit with recoil!');
  });

  it('says a kick that missed came down on its user, and a rage that is building, as FireRed does', () => {
    expect(eventToMessage({ type: 'recoil', user: 'player', name: 'Hitmonlee', damage: 20, crashed: true })).toBe(
      'Your HITMONLEE kept going and crashed!',
    );
    expect(eventToMessage({ type: 'rage-building', user: 'enemy', name: 'Tauros' }, 'Wild')).toBe(
      "Wild TAUROS's RAGE is building!",
    );
  });

  it('says what a two-turn move is doing on its first turn, as FireRed does', () => {
    const charging = (move: string, user: 'player' | 'enemy' = 'player') =>
      eventToMessage({ type: 'charging', user, name: 'Bulbasaur', move }, 'Wild');
    expect(charging('Solar Beam')).toBe('Your BULBASAUR took in sunlight!');
    expect(charging('Dig', 'enemy')).toBe('Wild BULBASAUR dug a hole!');
    expect(charging('Skull Bash')).toBe('Your BULBASAUR lowered its head!');
    expect(charging('Sky Attack')).toBe('Your BULBASAUR is glowing!');
    expect(charging('Bounce')).toBe('Your BULBASAUR sprang up!');
  });
});

describe('making room for a catch from inside the fight', () => {
  it('prices a row in squares and answers it above the list', () => {
    expect(formatPackRoomRow({ displayName: 'Super Potion', carried: 2, squares: 2 })).toBe(
      'SUPER POTION ×2 · 2sq',
    );
    // What one costs, and whether it is the end of it: the player cannot see
    // the packing, so the panel has to say whether one more drop is coming.
    expect(packRoomPrompt({ squares: 1, freesEnough: false })).toBe(
      'Frees 1 square - not enough yet.',
    );
    expect(packRoomPrompt({ squares: 4, freesEnough: true })).toBe(
      'Frees 4 squares - the ball follows.',
    );
    // Where one press is the end of it the line says what goes, however many:
    // three Potions went one at a time and unnoticed (22 Dec 2026).
    expect(packRoomPrompt({ itemId: 'potion', drops: 2, squares: 1, frees: 2, freesEnough: true })).toBe(
      'Put down 2 POTIONS - the ball follows.',
    );
    expect(packRoomPrompt({ itemId: 'money', drops: 50, squares: 1, freesEnough: true })).toBe(
      'Put down \u20bd50 - the ball follows.',
    );
    // Money stacks on a square, so a press puts down a square's worth and the
    // row counts it as the sum it is (playtest 29 B6, T5).
    expect(
      formatPackRoomRow({ itemId: 'money', displayName: 'Pokédollars', carried: 300, squares: 1 }),
    ).toBe('POKéDOLLARS \u20bd300 · 1sq');
    expect(packRoomPrompt({ itemId: 'money', drops: 50, squares: 1, freesEnough: false })).toBe(
      '\u20bd50 frees 1 square - not enough yet.',
    );
    // The row that changes nothing says so in the same place.
    expect(packRoomPrompt()).toBe('Keep everything. The catch is off.');
    // At a beaten legend's one throw, keeping the pack is letting it go.
    expect(packRoomPrompt(undefined, 'Zapdos')).toBe('Keep everything. ZAPDOS gets away.');
  });

  it('writes a page in the longest form every row on it fits', () => {
    const disc = { displayName: 'TM09 Bullet Seed', carried: 1, squares: 1 };
    const potion = { displayName: 'Super Potion', carried: 2, squares: 2 };
    expect(formatPackRoomRow(disc, 1)).toBe('TM09 BULLET SEED ×1');
    expect(formatPackRoomRow(disc, 2)).toBe('TM09 BULLET SEED');
    const width = (row: string): number => row.length * 5.6;
    // Short names keep their squares; one disc on the page drops them all.
    expect(packRoomRowForm([potion, potion, undefined], 10, width)).toBe(0);
    expect(packRoomRowForm([potion, disc, undefined], 10, width)).toBe(1);
    // KEEP THE PACK is never shortened, so it never decides the form.
    expect(packRoomRowForm([undefined], 10, () => 1_000)).toBe(0);
  });

  it('seats its prompt and every row inside the one battle panel', () => {
    const seats = [
      makeRoomPromptLayout,
      ...Array.from({ length: MAKE_ROOM_PAGE }, (_, index) => makeRoomRowLayout(index)),
    ];
    expect(seats.every(({ y }) => y >= 0 && y + 12 <= BATTLE_PANEL.height)).toBe(true);
    expect(
      seats.every(({ x }) => x >= BATTLE_PANEL.x && x < BATTLE_PANEL.x + BATTLE_PANEL.width),
    ).toBe(true);
  });
});

describe('the small wording faults the battles playtest found', () => {
  it('names the ball that was thrown (B5)', () => {
    expect(eventToMessage({ type: 'ball-thrown', name: 'Pikachu', ball: 'Great Ball' })).toBe(
      'Threw a GREAT BALL at PIKACHU!',
    );
    expect(eventToMessage({ type: 'ball-thrown', name: 'Pikachu', ball: 'Poké Ball' })).toBe(
      'Threw a POKé BALL at PIKACHU!',
    );
    expect(eventToMessage({ type: 'ball-thrown', name: 'Pikachu' })).toBe(
      'Threw a POKé BALL at PIKACHU!',
    );
  });

  it('writes POKé with a small accent in every list, as the command grid does', () => {
    expect(formatItemRow({ displayName: 'Poké Ball' }, 3)).toBe('POKé BALL ×3');
    expect(itemTargetPrompt({ displayName: 'Poké Ball' })).toBe('Use POKé BALL on whom?');
  });

  it('has a trainer send their next Pokemon out in their own name, not the player\'s "Go"', () => {
    expect(eventToMessage({ type: 'enemy-sent-out', trainer: 'MAYA', name: 'Pikachu' })).toBe(
      'MAYA sent out PIKACHU!',
    );
  });

  it('has a trainer whose Pokemon only got up again say so, in their own voice', () => {
    expect(eventToMessage({ type: 'enemy-sent-out', trainer: 'SORE LOSER RUFUS', name: 'Mankey', again: "That one didn't count!" })).toBe(
      'SORE LOSER RUFUS: "That one didn\'t count!"',
    );
  });

  it('says that Splash did nothing, as FireRed does', () => {
    expect(eventToMessage({ type: 'nothing-happened', user: 'enemy' })).toBe(
      'But nothing happened!',
    );
  });

  it("says Leftovers and a Focus Band in FireRed's own words", () => {
    expect(
      eventToMessage(
        { type: 'gear-heal', user: 'player', name: 'Charmander', item: 'Leftovers', amount: 2 },
        'Wild',
      ),
    ).toBe("Your CHARMANDER's LEFTOVERS restored its HP a little!");
    expect(
      eventToMessage({ type: 'gear-endured', user: 'enemy', name: 'Pidgey', item: 'Focus Band' }, 'Foe'),
    ).toBe('Foe PIDGEY hung on using its FOCUS BAND!');
    // MISSION 1's PIDGEY, with nothing to hang on by.
    expect(eventToMessage({ type: 'gear-endured', user: 'enemy', name: 'Pidgey' }, 'Wild')).toBe('Wild PIDGEY hung on!');
  });

  it("says a held berry was eaten, in FireRed's own words for each", () => {
    const cure = (status: string, item: string) =>
      eventToMessage({ type: 'berry-cure', user: 'enemy', name: 'Pidgey', item, status } as never, 'Foe');
    expect(cure('paralysis', 'CHERI BERRY')).toBe("Foe PIDGEY's CHERI BERRY cured paralysis!");
    expect(cure('poison', 'PECHA BERRY')).toBe("Foe PIDGEY's PECHA BERRY cured poison!");
    expect(cure('burn', 'RAWST BERRY')).toBe("Foe PIDGEY's RAWST BERRY healed its burn!");
    expect(cure('freeze', 'ASPEAR BERRY')).toBe("Foe PIDGEY's ASPEAR BERRY defrosted it!");
    expect(cure('sleep', 'CHESTO BERRY')).toBe("Foe PIDGEY's CHESTO BERRY woke it from its sleep!");
    expect(
      eventToMessage({ type: 'berry-heal', user: 'player', name: 'Bellsprout', item: 'ORAN BERRY', amount: 10 }),
    ).toBe("Your BELLSPROUT's ORAN BERRY restored health!");
  });

  it('moves the status tag off a plate on the line a berry cures it', () => {
    const cured = { type: 'berry-cure', user: 'player', name: 'Bellsprout', item: 'CHESTO BERRY', status: 'sleep' } as const;
    expect(statusAfterLine({ primary: 'sleep', confused: false }, cured)).toEqual({ primary: null, confused: false });
    expect(statusBeforeLines({ primary: null, confused: false }, [cured])).toEqual({ primary: 'sleep', confused: false });
  });

  it("says a Shed Skin cured its problem, in FireRed's own words", () => {
    const line = (status: string) =>
      eventToMessage(
        {
          type: 'ability',
          user: 'enemy',
          name: 'Ekans',
          ability: 'SHED SKIN',
          effect: 'shed',
          status,
        } as never,
        'Wild',
      );
    expect(line('poison')).toBe("Wild EKANS's SHED SKIN cured its poison problem!");
    expect(line('burn')).toBe("Wild EKANS's SHED SKIN cured its burn problem!");
    expect(line('paralysis')).toBe("Wild EKANS's SHED SKIN cured its paralysis problem!");
    expect(line('sleep')).toBe("Wild EKANS's SHED SKIN cured its sleep problem!");
    expect(line('freeze')).toBe("Wild EKANS's SHED SKIN cured its ice problem!");
  });

  it('names a status an ability kept off, shed or cleared as a thing, never an adjective (playtest 38 #81)', () => {
    const line = (effect: string, status: string, ability = 'INSOMNIA') =>
      eventToMessage({
        type: 'ability',
        user: 'player',
        name: 'Drowzee',
        ability,
        effect,
        status,
      } as never);
    expect(line('blocked-status', 'freeze', 'MAGMA ARMOR')).toBe(
      "Your DROWZEE's MAGMA ARMOR kept freezing off it!",
    );
  });

  it("says an ability refused a status in FireRed's own words", () => {
    const line = (status: string | undefined, ability: string) =>
      eventToMessage(
        {
          type: 'ability',
          user: 'enemy',
          name: 'Snorlax',
          ability,
          effect: 'blocked-status',
          status,
        } as never,
        'Wild',
      );
    expect(line('sleep', 'INSOMNIA')).toBe('Wild SNORLAX stayed awake using its INSOMNIA!');
    expect(line('paralysis', 'LIMBER')).toBe("Wild SNORLAX's LIMBER prevents paralysis!");
    expect(line('poison', 'IMMUNITY')).toBe("Wild SNORLAX's IMMUNITY prevents poisoning!");
    expect(line('burn', 'WATER VEIL')).toBe("Wild SNORLAX's WATER VEIL prevents burns!");
    expect(line('confusion', 'OWN TEMPO')).toBe("Wild SNORLAX's OWN TEMPO prevents confusion!");
    expect(line(undefined, 'INNER FOCUS')).toBe("Wild SNORLAX's INNER FOCUS prevents flinching!");
  });

  it("names the Pokemon a move did not affect, as FireRed's line does", () => {
    expect(
      eventToMessage({ type: 'effectiveness', multiplier: 0, user: 'enemy', name: 'Geodude' }),
    ).toBe("It doesn't affect Foe GEODUDE...");
    // Mid-line the player's own is "your", never "Your" (playtest, 20 Nov 2026).
    expect(
      eventToMessage({ type: 'effectiveness', multiplier: 0, user: 'player', name: 'Bulbasaur' }),
    ).toBe("It doesn't affect your BULBASAUR...");
  });
});

describe('the caption lines under and over a list', () => {
  it('space their words wider than their letters (playtest section 3, item 5)', () => {
    expect(captionWords('Standard catch rate.')).toBe('Standard catch rate.');
    expect(CAPTION_WORD_SPACE).toBe(' ');
  });
});

describe('a caption line too long for the panel', () => {
  // Characters stand in for pixels: a line "fits" when it is no longer than this.
  const within = (limit: number) => (line: string) => line.length <= limit;
  const summary = 'PIDGEY · NORMAL · PHYSICAL · POWER 40';

  it('keeps the wide word space while it fits', () => {
    expect(fitCaption(summary, within(80))).toBe(captionWords(summary));
  });

  it('closes the dot separators up before it would run off the panel', () => {
    expect(fitCaption(summary, (line) => !line.includes(' · ') && !line.includes('\u2004·'))).toBe(
      captionWords('PIDGEY·NORMAL·PHYSICAL·POWER 40'),
    );
    expect(fitCaption(summary, within(31))).toBe(captionWords('PIDGEY·NORMAL·PHYSICAL·POWER 40'));
  });
});

describe("the ball list's help line", () => {
  it('says the chance this throw catches it, as RUN says its odds, and no multiplier', () => {
    expect(describeBallGuidance(0.34)).toBe('34% chance to catch it.');
    expect(describeBallGuidance(0.5)).not.toMatch(/rate|x/);
  });

  it('never calls a small chance nothing', () => {
    expect(catchChanceLabel(0.002)).toBe('under 1%');
    expect(catchChanceLabel(0)).toBe('0%');
  });
});

describe('formatWildEscapeCommand', () => {
  it('says 100% only of a certain escape and 0% only of an impossible one', () => {
    expect(formatWildEscapeCommand(1)).toBe('RUN 100%');
    expect(formatWildEscapeCommand(255 / 256)).toBe('RUN 99%');
    expect(formatWildEscapeCommand(96 / 256)).toBe('RUN 38%');
    expect(formatWildEscapeCommand(1 / 256)).toBe('RUN 1%');
    expect(formatWildEscapeCommand(0)).toBe('RUN 0%');
  });
});

describe('a status tag moved line by line', () => {
  it('reads SLP until the line that wakes the Pokemon, then CNF until it snaps out', () => {
    const woke = { type: 'status-cured', user: 'enemy', name: 'PIDGEY', status: 'sleep' } as const;
    const snapped = {
      type: 'status-cured',
      user: 'enemy',
      name: 'PIDGEY',
      status: 'confusion',
    } as const;
    const confused = {
      type: 'status-applied',
      user: 'enemy',
      name: 'PIDGEY',
      status: 'confusion',
    } as const;
    // Asleep going in; confused, woken and snapped out of it by the turn's end.
    const before = statusBeforeLines({ primary: null, confused: false }, [confused, woke, snapped]);
    expect(shownStatusLabel(before)).toBe('SLP');
    const afterConfused = statusAfterLine(before, confused);
    expect(shownStatusLabel(afterConfused)).toBe('SLP');
    const afterWoke = statusAfterLine(afterConfused, woke);
    expect(shownStatusLabel(afterWoke)).toBe('CNF');
    expect(shownStatusLabel(statusAfterLine(afterWoke, snapped))).toBe('');
  });
});

describe('a status move caption', () => {
  it('loses sentences from the end to fit, and an empty line is still one line', () => {
    expect(captionBySentence('Restores 20 HP. Held, it is eaten at half HP.')).toEqual([
      'Restores 20 HP. Held, it is eaten at half HP.',
      'Restores 20 HP.',
    ]);
    expect(captionBySentence('')).toEqual(['']);
    expect(captionBySentence('vs PIDGEY: SUPER EFFECTIVE')).toEqual([
      'vs PIDGEY: SUPER EFFECTIVE',
    ]);
  });
});

describe('statusTagSeat', () => {
  const plate = { home: 82, hpLabelX: 15, levelLeft: 112 };

  it('stands where it always stood when the name leaves room', () => {
    expect(statusTagSeat({ ...plate, nameRight: 50, tagWidth: 18 })).toEqual({
      row: 'name',
      x: 82,
    });
  });

  it('follows a longer name rather than running into it', () => {
    expect(statusTagSeat({ ...plate, nameRight: 80, tagWidth: 18 })).toEqual({
      row: 'name',
      x: 80 + STATUS_TAG_GAP,
    });
  });

  it('takes the "HP:" label\'s place when the name row has no room left (playtest 47)', () => {
    // CHARMANDER at the plate's name size ran from 9 to past 82.
    expect(statusTagSeat({ ...plate, nameRight: 90, tagWidth: 18 })).toEqual({ row: 'bar', x: 15 });
  });
});

describe('a status move on a Pokemon that already has one', () => {
  it("says FireRed's line for the status it already has (playtest 47)", () => {
    // Sing on a sleeping Charmander said "already has a status condition!".
    expect(
      eventToMessage({
        type: 'status-already',
        user: 'player',
        name: 'Charmander',
        status: 'sleep',
      }),
    ).toBe('Your CHARMANDER is already asleep!');
    expect(
      eventToMessage({
        type: 'status-already',
        user: 'enemy',
        name: 'Pidgey',
        status: 'confusion',
      }),
    ).toBe('Foe PIDGEY is already confused!');
    expect(
      eventToMessage({ type: 'status-already', user: 'enemy', name: 'Pidgey', status: 'burn' }),
    ).toBe('Foe PIDGEY already has a burn.');
  });

  it('fails a move for a different status, as FireRed does', () => {
    expect(
      eventToMessage({
        type: 'status-already',
        user: 'player',
        name: 'Charmander',
        status: 'sleep',
        held: 'poison',
      }),
    ).toBe('But it failed!');
  });
});

/**
 * FireRed stands every picture on one line by its own empty rows
 * (`GetBattlerSpriteDefault_Y`): a front picture's feet on the foe's platform,
 * a back picture's base on the top of the text box, and a foe that flies or
 * floats lifted off its line by its elevation.
 */
/** The backdrop's art drawn on the battle screen: 255 wide to 320, 143 rows to 180 (`drawBackdrop`). */
const ART_TO_SCREEN = { across: BASE_STAGE_WIDTH / 255, down: 180 / 143 } as const;
/** Where a copy of the foe's platform, its top-left at `at` in the art, is drawn on the battle screen. */
const screenRect = (at: { readonly left: number; readonly top: number }) => ({
  left: at.left * ART_TO_SCREEN.across,
  top: at.top * ART_TO_SCREEN.down,
  right: (at.left + FOE_PLATFORM.right - FOE_PLATFORM.left + 1) * ART_TO_SCREEN.across,
  bottom: (at.top + FOE_PLATFORM.bottom - FOE_PLATFORM.top + 1) * ART_TO_SCREEN.down,
});

describe('where a Pokemon stands on the field', () => {
  /** The bottom edge of the lowest drawn row of a 64x64 picture drawn at this centre. */
  const base = (centre: number, scale: number, emptyRows: number) => centre + (32 - emptyRows) * scale;

  it('stands the player’s back picture on its own platform, whatever its empty rows', () => {
    const spot = combatantSpot('player', 0, 1);
    // Bulbasaur's back picture has sixteen empty rows under it, Charizard's four.
    expect(base(seatedSpriteY(spot, 'player', 1), spot.scale, 16)).toBeCloseTo(spot.ground);
    expect(base(seatedSpriteY(spot, 'player', 6), spot.scale, 4)).toBeCloseTo(spot.ground);
  });

  it("stands every back picture's cut on the panel's edge, its platform running on under the panel behind it (Olly's Wartortle)", () => {
    const spot = combatantSpot('player', 0, 1);
    // Stood on the middle of a whole platform, the straight cut every back
    // picture ends in read as the Pokemon sunk halfway into it; stood on a
    // panel with no platform behind it, as a Pokemon cut in half (the
    // cynic, row 1). On the panel's edge with its platform behind, it is
    // FireRed's own picture: the Pokemon goes on below the frame.
    expect(spot.ground).toBeGreaterThanOrEqual(BATTLE_PANEL.y);
    expect(spot.ground).toBeLessThanOrEqual(BATTLE_PANEL.y + 2);
    const platform = screenRect(SINGLE_PLAYER_PLATFORM);
    const rimTop = (SINGLE_PLAYER_PLATFORM.top + FOE_PLATFORM.rimTop - FOE_PLATFORM.top) * ART_TO_SCREEN.down;
    expect(rimTop).toBeLessThan(BATTLE_PANEL.y - 12);
    expect(platform.bottom).toBeGreaterThan(BATTLE_PANEL.y);
    expect(Math.abs(spot.x - (platform.left + platform.right) / 2)).toBeLessThan(2);
  });

  it("keeps every foe's head on the screen, lifting a flier only as far as there is room", () => {
    const spot = combatantSpot('enemy', 0, 1);
    for (const [dexId, [, , , head]] of Object.entries(BATTLE_PIC_COORDS)) {
      // Measured by the picture's own empty rows over its head: FireRed does
      // not centre them all, and Aerodactyl's and Zapdos's heads went off the top.
      const top = seatedSpriteY(spot, 'enemy', Number(dexId)) - (32 - head) * spot.scale;
      expect(top).toBeGreaterThanOrEqual(0);
    }
  });

  it('stands the foe on the back rim of its platform, wherever the platform is', () => {
    const rim = (SINGLE_FOE_PLATFORM.top + FOE_PLATFORM.rimTop - FOE_PLATFORM.top) * ART_TO_SCREEN.down;
    expect(Math.abs(combatantSpot('enemy', 0, 1).ground - rim)).toBeLessThan(1);
  });

  it("keeps the player's plate off both platforms and on the field", () => {
    const plate = statusPlateLayout('player', 0, 1);
    const clear = (rect: { left: number; top: number; right: number; bottom: number }) =>
      plate.x >= rect.right || plate.x + plate.width <= rect.left || plate.y >= rect.bottom || plate.y + plate.height <= rect.top;
    // As painted, the foe's platform ran under the player's plate.
    expect(clear(screenRect(SINGLE_FOE_PLATFORM))).toBe(true);
    expect(clear(screenRect(SINGLE_PLAYER_PLATFORM))).toBe(true);
    expect(plate.x + plate.width).toBeLessThanOrEqual(BATTLE_SCREEN_WIDTH - 8);
    expect(plate.y + plate.height).toBeLessThanOrEqual(BATTLE_PANEL.y);
  });

  it("stands the panel's frame a few pixels in from every edge of every screen, round all of the panel's words", () => {
    // Drawn past every screen's edges, only its top line ever showed: a flat
    // white slab with no frame (the first session's look, 9 Dec 2026).
    expect(PANEL_EDGE).toBeGreaterThan(1);
    const screens = [
      { width: BASE_STAGE_WIDTH, height: BASE_STAGE_HEIGHT },
      { width: MAX_STAGE_WIDTH, height: BASE_STAGE_HEIGHT },
      { width: MAX_STAGE_WIDTH, height: MAX_STAGE_HEIGHT },
      { width: 360, height: 362 },
      { width: 360, height: MAX_UPRIGHT_STAGE_HEIGHT },
    ];
    for (const screen of screens) {
      const offset = battleCompositionOffset(screen);
      const frame = battlePanelFrame(screen);
      const left = frame.x + offset.x;
      const top = frame.y + offset.y;
      expect([screen, left, screen.width - left - frame.width, screen.height - top - frame.height]).toEqual([
        screen,
        PANEL_EDGE,
        PANEL_EDGE,
        PANEL_EDGE,
      ]);
      expect(frame.y).toBe(BATTLE_PANEL.y);
      // Every word in the panel stands inside the frame's line.
      const grow = battleDepth(screen).grow;
      const lowest = moveGuidanceLayout(1, grow);
      expect(frame.x).toBeLessThan(BATTLE_PANEL.x);
      expect(frame.x + frame.width).toBeGreaterThan(BATTLE_PANEL.x + BATTLE_PANEL.width);
      expect(BATTLE_PANEL.y + lowest.y + lowest.height).toBeLessThan(frame.y + frame.height - 1);
    }
  });

  it('stands every foe’s feet on one line, and lifts a floating one off it', () => {
    const spot = combatantSpot('enemy', 0, 1);
    // Eevee: thirteen empty rows, standing. Geodude: eighteen, floating sixteen up.
    expect(base(seatedSpriteY(spot, 'enemy', 133), spot.scale, 13)).toBeCloseTo(spot.ground);
    expect(base(seatedSpriteY(spot, 'enemy', 74), spot.scale, 18)).toBeCloseTo(spot.ground - 16 * spot.scale);
  });

  it('stands the double battle’s foes on their platform low enough for the tallest picture to stay under their plates', () => {
    // Stood on the platform's back rim, 64 kinds - Gyarados, Articuno - put their heads under the foe's plates.
    const plate = statusPlateLayout('enemy', 0, 2);
    for (const slot of [0, 1]) {
      const spot = combatantSpot('enemy', slot, 2);
      expect(spot.ceiling).toBe(plate.y + plate.height);
      expect(spot.ground - 64 * spot.scale).toBeGreaterThanOrEqual(spot.ceiling);
    }
    expect(combatantSpot('enemy', 0, 2)).toMatchObject({ x: 202, y: 90, scale: 0.9 });
  });

  it('stands both of the player’s back pictures in a double on the top of their plates, so no cut hangs in mid-air', () => {
    for (const slot of [0, 1]) {
      const spot = combatantSpot('player', slot, 2);
      expect(spot.scale).toBe(1.1);
      // Bulbasaur's back picture, sixteen empty rows under it: its cut is the
      // plate row's top or below it, where the plate is drawn over it.
      expect(base(seatedSpriteY(spot, 'player', 1), spot.scale, 16)).toBeCloseTo(DOUBLE_PLAYER_GROUND);
      expect(spot.ground).toBe(DOUBLE_PLAYER_GROUND);
    }
    expect(combatantSpot('player', 0, 2).x).toBeLessThan(combatantSpot('player', 1, 2).x);
  });
});

describe('a single-target hit in a double battle', () => {
  it("says FireRed's 'used MOVE!' alone, as a single battle does: the bar that moves says whose HP it took", () => {
    const hit = { type: 'used-move', user: 'enemy', target: 'player', name: 'Staryu', move: 'Tackle', damage: 6 } as const;
    expect(eventToMessage({ ...hit, targetName: 'Bulbasaur' })).toBe('Foe STARYU used TACKLE!');
    expect(eventToMessage(hit)).toBe('Foe STARYU used TACKLE!');
  });
});

describe('the make-room list run to more than one page', () => {
  // AI playtest, 22 Nov 2026: the first page read as the whole pack, and an
  // Antidote was dropped before the RAID PACK on the next page was seen.
  it('says which page, and that there is more, at the prompt', () => {
    expect(makeRoomPageNote(0, MAKE_ROOM_PAGE)).toBe('');
    expect(makeRoomPageNote(0, MAKE_ROOM_PAGE + 1)).toBe('1/2 ▼');
    expect(makeRoomPageNote(1, MAKE_ROOM_PAGE + 1)).toBe('2/2 ▲');
  });

  it("says it at a phone's four cards a page too, in as few words as its one big line has room for (Olly, 22 Dec 2026)", () => {
    expect(makeRoomPageNote(0, 4, ROW_LIST_PAGE)).toBe('');
    expect(makeRoomPageNote(0, 5, ROW_LIST_PAGE)).toBe('1/2 ▼');
    const wide = (words: string): number => [...words].reduce((sum, letter) => sum + (bakedGlyph(`${BIG_SPEECH} ${GAME_FONT}`, letter, 'fill', 0)?.advance ?? 0), 0);
    const room = bigMenuFit({ width: 360, height: 362 }, 4, 'rows').line.width - wide('1/2 ▼') - 8;
    const choices = [undefined, { squares: 1, freesEnough: false }, { squares: 4, freesEnough: true }, { itemId: 'money', drops: 50, squares: 1, freesEnough: false }, { itemId: 'potion', drops: 2, squares: 1, frees: 2, freesEnough: true }, { itemId: 'parts-crate', drops: 1, squares: 4, freesEnough: true }];
    for (const choice of choices) {
      const ways = packRoomBriefly(choice);
      expect(ways[0]).toBe(packRoomPrompt(choice));
      expect(wide(ways[ways.length - 1])).toBeLessThanOrEqual(room);
      expect(new Set(ways.map((way) => /follows|yet|off/.exec(way)?.[0])).size, 'every way says the same thing').toBe(1);
    }
    expect(wide(packRoomBriefly(undefined, 'ARTICUNO')[1])).toBeLessThanOrEqual(room);
    // Two of a thing are never put down without the screen saying two.
    const several = packRoomBriefly({ itemId: 'super-potion', drops: 2, squares: 2, frees: 4, freesEnough: true });
    expect(several.every((way) => way.includes('2'))).toBe(true);
    expect(packRoomBriefly({ itemId: 'potion', drops: 2, squares: 1, frees: 2, freesEnough: true })[1]).toBe('2 POTIONS - the ball follows.');
    expect(wide('2 POTIONS - the ball follows.')).toBeLessThanOrEqual(room);
  });
});

describe('a battle row list run to more than one page', () => {
  it('marks its page as the make-room list does, with no keys to press in it', () => {
    expect(rowListPageNote(0, ROW_LIST_PAGE)).toBe('');
    expect(rowListPageNote(0, ROW_LIST_PAGE + 1)).toBe('1/2 ▼');
    expect(rowListPageNote(1, ROW_LIST_PAGE + 1)).toBe('2/2 ▲');
    expect(rowListPageNote(1, ROW_LIST_PAGE * 2 + 1)).toBe('2/3 ▼');
  });
});

describe("HEAL, the wild fight's sixth command", () => {
  it('uses the weakest medicine that makes the missing HP up, else the strongest', async () => {
    const { quickHealChoice, HEAL_COMMAND } = await import('./battlePresentation');
    const potions = [
      { id: 'super-potion', amount: 50 },
      { id: 'potion', amount: 20 },
      { id: 'fresh-water', amount: 30 },
    ];
    expect(quickHealChoice(potions, 15)?.id).toBe('potion');
    expect(quickHealChoice(potions, 25)?.id).toBe('fresh-water');
    expect(quickHealChoice(potions, 80)?.id).toBe('super-potion');
    expect(quickHealChoice([], 10)).toBeNull();
    // Not counted: ITEM counts the same Potions (the menus hunt, 2 Dec 2026).
    expect(HEAL_COMMAND).toBe('HEAL');
  });
});

describe("a status plate's rows", () => {
  // Orange Kid at CAPTION_FONT_SIZE draws 13 pixels tall: the HP numbers on a
  // single battle's player plate and the typing on a double battle's plate.
  const CAPTION_LINE_PIXELS = 13;

  it.each([
    ['a single battle, the player', statusPlateLayout('player', 0, 1)],
    ['a double battle, the foe', statusPlateLayout('enemy', 1, 2)],
    ['a double battle, the player', statusPlateLayout('player', 1, 2)],
  ])('stand inside the four-pixel frame: %s', (_, plate) => {
    // At 44 deep a double battle's plate drew the bottom half of WATER under
    // its own frame once the frame went from one pixel to FireRed's four.
    expect(plate.nameY).toBeGreaterThanOrEqual(FRAME_DEPTH);
    expect(plate.detailY + CAPTION_LINE_PIXELS).toBeLessThanOrEqual(plate.height - FRAME_DEPTH);
  });

  it("keep a double battle's player plates off the panel", () => {
    const plate = statusPlateLayout('player', 0, 2);
    expect(plate.y + plate.height).toBeLessThan(BATTLE_PANEL.y);
  });
});

describe("a phone's status plate, set big (Olly, 22 Dec 2026)", () => {
  const phones = [
    { width: 374, height: 355 },
    { width: 360, height: 362 },
    { width: 360, height: 464 },
    { width: 400, height: 256 },
  ];
  const wide = (words: string): number => [...words].reduce((sum, letter) => sum + (bakedGlyph(`${BIG_SPEECH} ${GAME_FONT}`, letter, 'fill', 0)?.advance ?? 0), 0);
  const plateOn = (screen: { width: number; height: number }, side: 'player' | 'enemy', slot = 0, unitCount = 1) =>
    bigPlateLayout(side, slot, unitCount, screen, unitCount > 1 ? 0 : battleDepth(screen).rise);

  it('stands on the screen, off the panel and off both Pokemon', () => {
    for (const screen of phones) {
      const offset = battleCompositionOffset(screen);
      const { rise } = battleDepth(screen);
      const foe = plateOn(screen, 'enemy');
      const own = plateOn(screen, 'player');
      for (const plate of [foe, own]) {
        expect(plate.x + offset.x).toBeGreaterThanOrEqual(4);
        expect(plate.x + offset.x + plate.width).toBeLessThanOrEqual(screen.width - 4);
        expect(plate.y + offset.y).toBeGreaterThanOrEqual(4);
      }
      // A picture is 64 across, drawn about its spot.
      const seen = combatantSpot('enemy', 0, 1, rise);
      expect(foe.x + foe.width).toBeLessThan(seen.x - 32 * seen.scale);
      const mine = combatantSpot('player', 0, 1, rise);
      expect(own.x).toBeGreaterThan(mine.x + 32 * mine.scale);
      expect(own.y + own.height).toBeLessThan(BATTLE_PANEL.y);
      // Under the foe's platform, as a laptop's is.
      expect(own.y).toBeGreaterThanOrEqual(Math.floor(screenRect(SINGLE_FOE_PLATFORM).bottom) - rise);
    }
  });

  it('holds the longest name there is beside Lv 100, and the most HP beside its bar', () => {
    const longest = Math.max(...ALL_SPECIES.map(({ name }) => wide(name.toUpperCase())));
    expect(longest).toBeGreaterThan(100);
    for (const screen of phones) {
      const own = plateOn(screen, 'player');
      expect(longest + 4 + wide('Lv 100')).toBeLessThanOrEqual(own.width - own.inset * 2);
      expect(own.barX + own.barWidth + 3 + wide('704/704')).toBeLessThanOrEqual(own.numbersX);
      for (const status of ['HP:', 'PSN', 'BRN', 'PAR', 'SLP', 'FRZ', 'CNF']) {
        expect(own.hpLabelX + wide(status), status).toBeLessThan(own.barX);
      }
      expect(own.barWidth).toBeGreaterThanOrEqual(60);
    }
  });

  it('sets the cards a Pokemon is chosen from as big, six of them on the screen above the panel', () => {
    const ARROW = 16;
    const longest = Math.max(...ALL_SPECIES.map(({ name }) => wide(name.toUpperCase())));
    for (const screen of phones) {
      const offset = battleCompositionOffset(screen);
      const { slot, parts, fontSize, statusForLevel } = partyCards({ ...screen, zoom: 1 });
      expect(fontSize).toBe(BIG_SPEECH);
      const slots = Array.from({ length: 6 }, (_, index) => slot(index));
      for (const each of slots) {
        expect(each.x + offset.x).toBeGreaterThanOrEqual(4);
        expect(each.x + offset.x + each.width).toBeLessThanOrEqual(screen.width - 4);
        expect(each.y + offset.y).toBeGreaterThanOrEqual(2);
        expect(each.y + each.height).toBeLessThan(BATTLE_PANEL.y);
      }
      expect(slots[1].x).toBeGreaterThanOrEqual(slots[0].x + slots[0].width);
      expect(slots[2].y).toBeGreaterThanOrEqual(slots[0].y + slots[0].height);
      const { width, height } = slots[0];
      expect(parts.name.x + ARROW + longest).toBeLessThanOrEqual(width - 4);
      expect(parts.level.x + wide('Lv 100') + 3 + wide('704/704')).toBeLessThanOrEqual(parts.health.right);
      expect(parts.bar.y + 8).toBeLessThanOrEqual(height - 3);
      // No third row for a status, so it takes the level's place.
      expect(statusForLevel).toBe(true);
    }
    expect(partyCards({ width: 400, height: 240, zoom: 3 }).slot(3)).toEqual({ ...partySlotLayout(3), ...PARTY_SLOT });
  });

  it("stands a double battle's four side by side, each pair on one row", () => {
    for (const screen of phones) {
      const offset = battleCompositionOffset(screen);
      for (const side of ['enemy', 'player'] as const) {
        const [first, second] = [0, 1].map((slot) => plateOn(screen, side, slot, 2));
        expect(first.x + offset.x).toBeGreaterThanOrEqual(4);
        expect(second.x).toBeGreaterThan(first.x + first.width);
        expect(second.x + second.width + offset.x).toBeLessThanOrEqual(screen.width - 4);
        expect(first.y).toBe(second.y);
      }
      expect(plateOn(screen, 'enemy', 0, 2).y + plateOn(screen, 'enemy', 0, 2).height).toBeLessThanOrEqual(combatantSpot('enemy', 0, 2).ceiling);
      expect(plateOn(screen, 'player', 0, 2).y + plateOn(screen, 'player', 0, 2).height).toBeLessThan(BATTLE_PANEL.y);
    }
  });
});

describe('where the battle stands on a screen', () => {
  it('is centred on every landscape screen, as it always was', () => {
    expect(battleCompositionOffset({ width: 320, height: 240 })).toEqual({ x: 0, y: 0 });
    expect(battleCompositionOffset({ width: 400, height: 256 })).toEqual({ x: 40, y: 8 });
  });

  it('stands on the foot of an upright screen, its taller text box along the bottom', () => {
    // The screen's foot is 248 down the composition, where a 256 screen's is,
    // and the panel grows up from it by `battleDepth`'s grow; the panel's
    // window (`battlePanelFrame`) stands a few pixels above the foot.
    const screen = { width: 360, height: MAX_UPRIGHT_STAGE_HEIGHT };
    const offset = battleCompositionOffset(screen);
    const frame = battlePanelFrame(screen);
    expect(offset).toEqual({ x: 20, y: MAX_UPRIGHT_STAGE_HEIGHT - 248 - battleDepth(screen).grow });
    expect(frame.y + frame.height).toBe(MAX_UPRIGHT_STAGE_HEIGHT - offset.y - PANEL_EDGE);
  });
});

describe('a battle on a tall screen (the missions tester\'s phone pass, 6 Dec 2026: "two-thirds plain sky")', () => {
  // The battle's screens at 360x740 and 412x915 upright, and the tallest.
  const tall = [362, 464, MAX_UPRIGHT_STAGE_HEIGHT].map((height) => ({ width: 360, height }));

  it('is flat on any screen no taller than a landscape one, so nothing there moves', () => {
    for (const height of [240, 256]) {
      expect(battleDepth({ width: 400, height })).toEqual(FLAT_BATTLE);
    }
    expect(moveCommandLayout(3)).toEqual(moveCommandLayout(3, FLAT_BATTLE.grow));
    expect(mainCommandLayout(4, 6)).toEqual({ x: mainCommandLayout(4, 6).x, y: 36 });
    expect(combatantSpot('enemy', 0, 1)).toEqual(combatantSpot('enemy', 0, 1, 0));
  });

  it('spends a tall screen on a taller panel and a deeper field, and keeps some sky', () => {
    for (const screen of tall) {
      const { grow, rise } = battleDepth(screen);
      const sky = battleCompositionOffset(screen).y;
      expect(grow).toBe(PANEL_GROW_MOST);
      expect(rise).toBeGreaterThanOrEqual(32);
      expect(rise).toBeLessThanOrEqual(FIELD_RISE_MOST);
      // The foe's plate stands back with its Pokemon and still has sky over it.
      expect(statusPlateLayout('enemy', 0, 1, rise).y + sky).toBeGreaterThanOrEqual(24);
      expect(combatantSpot('enemy', 0, 1, rise).ground).toBe(combatantSpot('enemy', 0, 1).ground - rise);
      // The player's side stays on the panel.
      expect(combatantSpot('player', 0, 1, rise)).toEqual(combatantSpot('player', 0, 1));
      expect(statusPlateLayout('player', 0, 1, rise)).toEqual(statusPlateLayout('player', 0, 1));
    }
  });

  it('lays the buttons on an even grid across the panel, one gap between any two and from the frame', () => {
    for (const columns of [2, 3]) {
      const left = panelButton(0, columns, 4, 52);
      const right = panelButton(columns - 1, columns, 4, 52);
      expect(left.x - (BATTLE_PANEL.x + 4)).toBe(0);
      expect(BATTLE_PANEL.x + BATTLE_PANEL.width - 4 - (right.x + right.width)).toBeLessThanOrEqual(columns - 1);
      expect(panelButton(1, columns, 4, 52).x - (left.x + left.width)).toBe(4);
      expect(panelButton(columns, columns, 4, 52).y - (left.y + left.height)).toBe(4);
    }
  });

  it('makes every move and command a button a thumb can hit, inside the taller panel', () => {
    const grow = PANEL_GROW_MOST;
    const inside = BATTLE_PANEL.height + grow;
    for (let index = 0; index < 4; index += 1) {
      const row = moveCommandLayout(index, grow);
      const button = rowButton(index, grow);
      // The row's words stand inside its button.
      expect(row.x).toBeGreaterThan(button.x);
      expect(row.x + row.width).toBeLessThanOrEqual(button.x + button.width);
      // 40 game pixels is 40 CSS pixels at 360 wide, and more on a wider phone.
      expect(button.height).toBeGreaterThanOrEqual(40);
      expect(button.y + button.height).toBeLessThanOrEqual(moveGuidanceLayout(0, grow).y);
      expect(row.y + rowTextDrop(row) + 16).toBeLessThanOrEqual(row.y + row.height);
    }
    expect(moveGuidanceLayout(1, grow).y + moveGuidanceLayout(1, grow).height).toBeLessThanOrEqual(inside - 2);
    // A double battle asks under a line naming whose turn it is (`whatWillLayout`).
    for (let index = 0; index < 6; index += 1) {
      expect(mainCommandLayout(index, 6, true, grow).button!.y).toBeGreaterThanOrEqual(whatWillLayout.y + 13);
    }
    for (const count of [3, 4, 6]) {
      for (let index = 0; index < count; index += 1) {
        const { button } = mainCommandLayout(index, count, false, grow);
        expect(button?.height).toBeGreaterThanOrEqual(44);
        expect(button!.y + button!.height).toBeLessThanOrEqual(inside - 4);
        expect(button!.x + button!.width).toBeLessThanOrEqual(BATTLE_PANEL.x + BATTLE_PANEL.width - 4);
      }
    }
  });
});

describe("a fight's menu on a phone, set big (Olly, 22 Dec 2026, of the lettering on every screen)", () => {
  /** A small phone, the narrowest and a tall one upright, and one on its side. */
  const phones = [
    { width: 374, height: 282 },
    { width: 360, height: 362 },
    { width: 360, height: 464 },
    { width: 400, height: 256 },
  ];
  /** As the canvas sets it: the shipped glyphs' own advances. */
  const wide = (words: string): number => [...words].reduce((sum, letter) => sum + (bakedGlyph(`${BIG_SPEECH} ${GAME_FONT}`, letter, 'fill', 0)?.advance ?? 0), 0);
  const ARROW = 16;

  it('stands its buttons and its line inside the panel, clear of each other, at every size', () => {
    for (const screen of phones) {
      const frame = battlePanelFrame(screen);
      for (const [count, kind, asked] of [[3, 'commands'], [4, 'commands'], [6, 'commands'], [6, 'commands', true], [4, 'rows'], [2, 'answers']] as const) {
        const { buttons, line } = bigMenuFit(screen, count, kind, asked);
        expect(buttons).toHaveLength(count);
        for (const button of buttons) {
          expect(button.x).toBeGreaterThanOrEqual(frame.x + 4);
          expect(button.x + button.width).toBeLessThanOrEqual(frame.x + frame.width - 4);
          // Inside the window's own line, with paper between.
          expect(button.y).toBeGreaterThanOrEqual(3);
          expect(button.y + button.height).toBeLessThanOrEqual(frame.height - 3);
          // Its letters are fifteen dots tall, with paper over and under them.
          expect(button.height).toBeGreaterThanOrEqual(20);
        }
        expect(new Set(buttons.map(({ x, y }) => `${x},${y}`)).size).toBe(count);
        // The middle of the line is outside every button's rows.
        const middle = line.y + speechRow(BIG_SPEECH) / 2;
        if (kind !== 'commands' || asked) {
          expect(buttons.every((button) => middle + 8 <= button.y || middle - 8 >= button.y + button.height)).toBe(true);
        }
      }
    }
  });

  it('keeps two rows of moves more than half a letter apart on a phone on its side (Olly, 22 Dec 2026)', () => {
    const LETTER = 14;
    const [first, , third] = bigMenuFit({ width: 400, height: 256 }, 4, 'rows').buttons;
    expect(third.y - first.y - LETTER).toBeGreaterThanOrEqual(9);
  });

  it('is a thumb deep on a phone held upright', () => {
    for (const screen of phones.slice(1, 3)) {
      for (const button of bigMenuFit(screen, 4, 'rows').buttons) {
        expect(button.height).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it('holds every move there is, whole, and every medicine and ball beside its picture', () => {
    const items = ITEM_DEFINITIONS.filter(({ category }) => category === ItemCategory.Medicine || category === ItemCategory.PokeBall);
    expect(items.length).toBeGreaterThan(8);
    for (const screen of phones) {
      const room = bigMenuFit(screen, 4, 'rows').buttons[0].width - BIG_BUTTON_INSET;
      for (const move of Object.values(MOVE_CATALOGUE)) {
        expect(wide(move.name.toUpperCase()), move.name).toBeLessThanOrEqual(room - ARROW);
      }
      for (const item of items) {
        expect(wide(formatItemRow(item, 2).replace(/ ×2$/, '')), item.displayName).toBeLessThanOrEqual(room - 20);
      }
      const commands = bigMenuFit(screen, 6, 'commands').buttons[0].width - BIG_BUTTON_INSET - ARROW;
      for (const command of ['FIGHT', 'POKéMON', 'BALL ×12', 'ITEM ×12', 'RUN 100%', 'HEAL']) {
        expect(wide(command), command).toBeLessThanOrEqual(commands);
      }
    }
  });

  it('asks each question in one line', () => {
    for (const screen of phones) {
      const { width } = bigMenuFit(screen, 2, 'answers').line;
      for (const ways of [aboutToUseBriefly('Kangaskhan'), nicknameBriefly('Kangaskhan'), letLegendGoBriefly('Articuno'), [whatWillLine('Kangaskhan')]]) {
        expect(ways.some((way) => wide(way) <= width), ways[0]).toBe(true);
      }
    }
  });

  it('says of a move its type, power and PP, or how it lands when that is news', () => {
    const on = (name: string, ...types: PokemonType[]) => ({ name, types });
    const plain = { base: TACKLE, pp: 18 };
    expect(bigMoveLines(describeMoveGuidance(plain, on('Rattata', PokemonType.Normal)), plain)[0]).toBe('NORMAL · POWER 35 · PP 18/35');
    const vines = { base: VINE_WHIP, pp: 9 };
    const resisted = describeMoveGuidance(vines, on('Bulbasaur', PokemonType.Grass));
    expect(bigMoveLines(resisted, vines)).toEqual([`NOT VERY EFFECTIVE · PP 9/${VINE_WHIP.pp}`, 'NOT VERY EFFECTIVE']);
    // In a double battle whose move it is comes first.
    expect(bigMoveLines(resisted, vines, 'Oddish')[1]).toBe('ODDISH · NOT VERY EFFECTIVE');
    for (const screen of phones) {
      const { width } = bigMenuFit(screen, 4, 'rows').line;
      expect(wide('ELECTRIC · POWER 120 · PP 10/10')).toBeLessThanOrEqual(width);
      expect(bigMoveLines(resisted, vines, 'Kangaskhan').some((line) => wide(line) <= width)).toBe(true);
    }
  });
});
