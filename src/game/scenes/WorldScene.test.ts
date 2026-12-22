import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  RAID_CLOCK_CAUTION_MS,
  RAID_CLOCK_URGENT_MS,
  raidClockAlertTier,
  raidClockView,
  raidLight,
} from './raidHud';
import { ENRAGE_GRACE_MS } from '../run/RunManager';
import { RAID_DURATION_MS } from '../run/raidClock';

const sceneSource = await readFile(new URL('./WorldScene.ts', import.meta.url), 'utf8');
const battleSceneSource = await readFile(new URL('./BattleScene.ts', import.meta.url), 'utf8');
const extractionSceneSource = await readFile(new URL('./ExtractionScene.ts', import.meta.url), 'utf8');

/**
 * Every caption on the map used to be permanent, and on a 400x256 stage seven
 * of them left no map to walk. `ui/captionReveal.ts` is the rule now, and this
 * holds the scene to it: a new caption declares what kind of thing it is and
 * which tiles it is about, or it cannot be built at all.
 */
describe('the map speaks only when asked', () => {
  it('seats captions clear of the hunter and of an open dialogue box', () => {
    const keepClear = sceneSource.slice(sceneSource.indexOf('private captionKeepClear('));
    const standing = keepClear.slice(0, keepClear.indexOf('return [...signs'));
    // The hunter is a standing figure like any other (playtest 45, finding 7).
    expect(standing).not.toContain('HUNTER_FIGURE_ID');
    const contain = sceneSource.slice(sceneSource.indexOf('private containWorldLabels('));
    const furniture = contain.slice(0, contain.indexOf('placeCaptions('));
    // The dialogue box is furniture while it is up (finding 8).
    expect(furniture).toMatch(/this\.dialogBox\?\.visible[\s\S]*speechGround[\s\S]*\.\.\.dialog\]/);
  });

  it('gives every caption on the map a voice and the tiles it is about', () => {
    const captions = sceneSource.match(/new WorldLabel\(this, \{/g) ?? [];
    expect(captions.length).toBeGreaterThan(5);
    // One `speech:` per caption, and no positional constructor left anywhere.
    expect((sceneSource.match(/speech: \{[\s\S]*?voice:/g) ?? [])).toHaveLength(captions.length);
    expect(sceneSource).not.toContain('new WorldLabel(\n');
  });

  it('asks every caption whether it speaks before any of them is seated', () => {
    const asked = sceneSource.indexOf('label.describe(audience)');
    const seated = sceneSource.indexOf('placeCaptions(');
    expect(asked).toBeGreaterThan(0);
    expect(asked).toBeLessThan(seated);
    expect(sceneSource).toContain('isLooking(this.lookMs, this.controls.look.isDown)');
  });

  it('advances the look before the early returns, so it answers under a dialogue too', () => {
    const look = sceneSource.indexOf('this.lookMs = advanceLookMs(');
    const firstReturn = sceneSource.indexOf('this.answerRadioKey();');
    expect(look).toBeGreaterThan(0);
    expect(look).toBeLessThan(firstReturn);
    // Phaser reuses one scene instance per raid - see `resetStateFromPreviousRaid`.
    expect(sceneSource).toContain('this.lookMs = 0;');
  });

  it('is the only thing the exits say for themselves, and only once they are open', () => {
    expect(sceneSource).toContain("speech: { voice: 'exit', tiles: [point.position], open: isOpen }");
    expect(sceneSource).toContain('label.setOpen(isOpen);');
  });
});

describe('in-run objective HUD layout', () => {
  it('draws the clock and the compass, and no job, hunter or find chip', () => {
    // The panel this replaced was a fixed 164x37 slab over the top-left of the
    // map; the job, hunter and find chips after it went too (the captain, 28 Nov 2026).
    expect(sceneSource).toContain('compass: this.raidCompassView(),');
    expect(sceneSource).not.toContain('objectiveLines:');
    expect(sceneSource).not.toContain('prize: looking');
    expect(sceneSource).not.toContain('RaidWayMark');
  });

  it('keeps the active contract destination visible and direction-aware', () => {
    expect(sceneSource).toContain('TRAVEL TO ${worldMapName(contract.mapId).toUpperCase()}');
    // The cue is the marker's own short name, so a contract with three stops
    // names the one you are nearest rather than a hard-coded objective - and
    // a stop through a door is pointed at through the door (`areaRoutes.ts`).
    expect(sceneSource).toContain('${next.cue}: ${this.headingTo(next.position)}');
    expect(sceneSource).toContain(
      'directionTo(this.currentTile, wayTowards(this.currentMap, this.currentTile, target))',
    );
    // And how far the radio says the hunter is is the walk there through those
    // doors, not a straight count across the grid the places are laid on.
    expect(sceneSource).toContain('stepsTowards(this.currentMap, this.currentTile, this.hunterState.position)');
    // Which stop is nearest is asked the same way (`nearestByWalk`), of the
    // stops the pack can make: a drop it cannot fill is passed by.
    expect(sceneSource).toContain('nearestByWalk(this.currentMap, this.currentTile, fillable)');
    // A raid room's phrase list names each number key in brackets (`phraseListLines`).
    expect(sceneSource).toContain('phraseListLines(ROOM_PHRASES)');
    expect(sceneSource).toContain('this.contractTarget(contractSteps)');
    // A contract that banks through one exit says so on the map too, because
    // the temptation is a gate the player walks past with the job in hand.
    expect(sceneSource).toContain('BANK VIA ${label}: ${this.headingTo(exit.position)}');
  });

  it('names route transitions from map data and hides areas the first contract does not need', () => {
    expect(sceneSource).toContain('createRouteTransitionLabels');
    expect(sceneSource).toContain('worldMapName(warp.destinationMapId).toUpperCase()');
    expect(sceneSource).toContain('poi.label');
    // No area name is hard-coded, so a label can never contradict the map data.
    expect(sceneSource).not.toContain("'VIRIDIAN FOREST'");
    expect(sceneSource).not.toContain("'PALLET TOWN'");
  });
});

describe('finishing a step on an extraction tile', () => {
  const step = sceneSource.slice(
    sceneSource.indexOf('if (this.tryStartHunterBattle()) {', sceneSource.indexOf('private advanceStep(')),
    sceneSource.indexOf('private showIdlePose('),
  );

  it('resolves the exit before rolling an encounter, and rolls nothing after it', () => {
    // Authored exits stand in tall grass. Rolling first used to resolve the raid
    // and start a wild battle in the same tick, tearing down the scene the
    // result screen was scheduled on: the raid banked and the player came back
    // to a dead world. Extraction is a destination, so it wins the tick.
    expect(step).toContain('if (this.tryExtract()) {');
    expect(step.indexOf('if (this.tryExtract()) {')).toBeLessThan(
      step.indexOf('stepRolls(this.currentMap, this.currentTile)'),
    );
    expect(step.indexOf('this.transitionToBattle({')).toBeLessThan(step.length);
    expect(step.slice(step.indexOf('this.transitionToBattle({'))).not.toContain('tryExtract');
  });

  it('reports whether it took the step, so a locked exit also stops the tick', () => {
    const extract = sceneSource.slice(
      sceneSource.indexOf('private tryExtract('),
      sceneSource.indexOf('private tryExtractWhereStanding('),
    );

    expect(extract).toContain('private tryExtract(): boolean {');
    // No exit under the player lets the tick go on. Any other stops it, however
    // the ride there answers (`getOnRide`): held for the mission's thing,
    // locked, asking first with another job in hand, or gone with them.
    expect(extract).toContain('if (!point) {\n      return false;\n    }\n    this.getOnRide(point);\n    return true;\n  }');
  });
});

/**
 * A trainer's watch is only a price if finishing a step inside it is what
 * starts the fight, and if nothing else on that tile can be used to buy a free
 * pass through it. Both of these were found by walking the road: the second one
 * because a generated cache landed on a watched tile, the collection returned
 * early, and the checkpoint was walked past without a word.
 */
describe('finishing a step in a trainer watch', () => {
  const step = sceneSource.slice(
    sceneSource.indexOf('private advanceStep('),
    sceneSource.indexOf('private showIdlePose('),
  );

  it('challenges after the exit is resolved and before the grass is rolled', () => {
    expect(step).toContain('if (this.tryTrainerChallengeAt(this.currentTile)) {');
    expect(step.indexOf('if (this.tryExtract()) {')).toBeLessThan(
      step.indexOf('if (this.tryTrainerChallengeAt(this.currentTile)) {'),
    );
    expect(step.indexOf('if (this.tryTrainerChallengeAt(this.currentTile)) {')).toBeLessThan(
      step.indexOf('stepRolls(this.currentMap, this.currentTile)'),
    );
  });

  it('still challenges on the step that takes something off the watched tile', () => {
    expect(step).toContain('this.tryTrainerChallengeAt(this.currentTile, spoken)');
    // Everything a step can do on its own tile reports its line instead of
    // showing it, so the deed and the challenge arrive as one dialogue rather
    // than one erasing the other. A landmark is on that footing too, or a
    // watched lane could be worked for free by standing on whatever is in it.
    expect(sceneSource).toContain('private tryCollectLootAt(position: GridPosition, stepped = false): readonly string[] | null');
    expect(sceneSource).toContain(
      'private tryMakeContractStopAt(position: GridPosition): string | null',
    );
    expect(sceneSource).toContain(
      'private tryActivatePoiAt(position: GridPosition, steppedOn = false): readonly string[] | null',
    );
  });

  it('reads the watch off the trainer facing and the terrain, not off entities', () => {
    const sight = sceneSource.slice(
      sceneSource.indexOf('private isSightBlocked('),
      sceneSource.indexOf('private isBlocked('),
    );
    expect(sight).toContain('this.collisionData[tile.y]?.[tile.x] !== false');
    expect(sight).not.toContain('this.currentMap.entities');
  });
});

describe('battle return recovery', () => {
  it('clears the battle-transition lock before rebuilding the returned world', () => {
    expect(sceneSource).toContain('this.isWarping = false;');
    expect(sceneSource).toContain('this.targetTile = null;');
    expect(sceneSource).toContain('this.stepProgress = 0;');
  });
});

describe('hunter disengagement wiring', () => {
  it('places the escaped hunter after the map is rebuilt but before its sprite exists', () => {
    const create = sceneSource.slice(sceneSource.indexOf('public create('));
    const rebuild = create.slice(0, create.indexOf('this.createPlayer()'));

    expect(rebuild).toContain('this.createMap();');
    expect(rebuild).toContain('this.applyPendingHunterBreakaway();');
    expect(rebuild.indexOf('this.createMap();')).toBeLessThan(
      rebuild.indexOf('this.applyPendingHunterBreakaway();'),
    );
    expect(rebuild.indexOf('this.applyPendingHunterBreakaway();')).toBeLessThan(
      rebuild.indexOf('this.createEntities();'),
    );
  });

  it('holds both pursuit and re-contact while the hunter has lost the trail', () => {
    const pursuit = sceneSource.slice(sceneSource.indexOf('private advanceHunterPursuit('));
    const contact = sceneSource.slice(sceneSource.indexOf('private tryStartHunterBattle('));

    expect(pursuit.slice(0, pursuit.indexOf('const aggression'))).toContain(
      'isHunterSearching(this.hunterState)',
    );
    expect(contact.slice(0, contact.indexOf('this.pendingTrainerBattle'))).toContain(
      'isHunterSearching(this.hunterState)',
    );
  });

  it('spends the search window on the raid clock, so standing still burns it too', () => {
    const clock = sceneSource.slice(
      sceneSource.indexOf('private advanceRunClock('),
      sceneSource.indexOf('private refreshExtractionMarkers('),
    );
    // The window and the raid are billed the same milliseconds, so anything that
    // stops one stops the other and an escape can never be idled away for free.
    expect(clock).toContain('this.runSession.manager.tick(clockMs)');
    expect(clock).toContain('this.advanceHunterSearch(clockMs);');
    expect(sceneSource).toContain('tickHunterSearch(this.hunterState, deltaMs)');
  });

  it('stops the raid clock once the raid has committed to a battle', () => {
    // Being caught opens a modal the player did not ask for and cannot walk out
    // of. Charging them raid time for reading it is charging them for the fight
    // twice, and battles themselves are free.
    const clock = sceneSource.slice(
      sceneSource.indexOf('private advanceRunClock('),
      sceneSource.indexOf('private refreshExtractionMarkers('),
    );
    // A placed Pokemon met on the map commits to its fight the same way: the
    // cry is read and the battle follows, so neither is billed. Nor is the
    // world going to pieces into the fight (`world/battleWipe.ts`). Nor is the
    // view's glance out to the ride Oak calls in and back, which the player
    // cannot press through (`world/rideGlance.ts`). Nor is the clock while it
    // winds on to its first five minutes (`ui/woundClock.ts`). Nor is the
    // question of a nickname, as the naming screen after it never was. Nor is
    // the breath before Oak speaks on a first landing, nor a box that has not
    // come in yet, over whatever the player has just picked up. And MISSION 1's
    // raid, which cannot be lost, stops its clock short of the minute.
    expect(clock.replace(/\s+/g, ' ')).toContain(
      "this.pendingTrainerBattle || this.pendingWildBattle || this.battleWipe !== undefined || this.openingBriefingOpen || this.landingBreathMs !== undefined || this.dialogBox.unseen || this.beingNamed !== undefined || this.wireless !== undefined || this.rideGlance !== undefined || this.clockGrows !== undefined || cutsceneRunning || this.runSession.race?.phase === 'countdown' ? 0 : this.outForAPidgey() ? Math.min(deltaMs, Math.max(0, this.runSession.manager.remainingMs() - PIDGEY_CLOCK_KEPT_MS)) : deltaMs;",
    );
    // A race's countdown is the world's own beat too (`world/races.ts`).
    // And the same rule for an authored beat: the raid is charged for time the
    // player can spend and never for time the world spends on itself, so a
    // cutscene running itself is free and one waiting on a line is billed.
    expect(clock).toContain(
      'const cutsceneRunning = this.cutscene !== undefined && !this.cutscene.waitingForPlayer;',
    );
  });

  it('binds no key a raid does nothing with: K is not captured or watched', () => {
    // The navigation audit (25 Nov 2026): K saved the free-roam game, and a raid
    // saves itself, so it was captured and swallowed for nothing.
    expect(sceneSource).not.toContain('KeyCodes.K,');
    expect(sceneSource).not.toContain('KeyCodes.K)');
    expect(sceneSource).not.toContain('this.controls.save');
  });

  it('answers a direction key under a dialogue by naming the key that reads on, never by reading on', () => {
    // A box that only answers to SPACE and ENTER never said so, so the reflex -
    // press a direction - used to advance the ones the world raised on its own.
    // Arrows only move (the navigation audit, 25 Nov 2026): the box names SPACE.
    const advance = sceneSource.slice(
      sceneSource.indexOf('private isDialogAdvancePressed('),
      sceneSource.indexOf('private handleDialogInput('),
    );
    expect(advance).toContain('this.isInteractionPressed()');
    expect(advance).toContain('this.directionKeys.some(');
    expect(advance).toContain('this.dialogBox.nudge();');
    expect(advance).toContain('return false;');
    const directionKeys = sceneSource.slice(
      sceneSource.indexOf('private get directionKeys('),
      sceneSource.indexOf('private isInteractionPressed('),
    );
    for (const key of ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd']) {
      expect(directionKeys).toMatch(new RegExp(`\\b${key}\\b`));
    }
    expect(sceneSource).toContain('if (!this.isDialogAdvancePressed()) {');
    // The hunter's arrival is not one of them: it is an edge glow and the chip
    // naming the rival, never a box that stops the player (`hunterWarning.ts`).
    // A beaten hunter back for the enrage arrives through the same call.
    expect(sceneSource).toContain('this.hunterArrives(returning);');
    expect(sceneSource.slice(sceneSource.indexOf('private hunterArrives('))).not.toMatch(
      /^[^}]*this\.interrupt\(/,
    );
    // Being caught, and being seen by a watch, are both authored beats now, and
    // the line each of them ends on is still an interruption - raised once, by
    // the one call the cutscene runner makes.
    expect(sceneSource).toContain('hunterCatchCutscene(');
    expect(sceneSource).toContain('trainerApproachCutscene(');
    expect(sceneSource).toContain('this.interrupt(frame.speech.lines, frame.speech.about);');
    expect(sceneSource).toContain("this.dialogBox.showMessages(spokenLines(linesSpoken(entity!, this.defeatedBosses), this.hunterRival().name));");
    // And it is on the per-raid reset list, because it outlives the scene otherwise.
    const reset = sceneSource.slice(
      sceneSource.indexOf('private resetStateFromPreviousRaid('),
      sceneSource.indexOf('public create('),
    );
    expect(reset).toContain('this.spentPresses = new SpentPresses();');
  });

  it("tells Oak's wireless how long an escape still holds, and who is after the player", () => {
    // What he says of it is `objectives/oakWireless.ts`; the scene hands over the facts.
    expect(sceneSource).toContain('const lostForMs = this.hunterBlindMs();');
    expect(sceneSource).toContain('const distance = this.hunterStepsAway();');
    expect(sceneSource).toContain('alertDistance: HUNTER_ALERT_DISTANCE,');
    expect(sceneSource).toContain('...(hunter ? { hunter } : {}),');
  });

  it("holds the world and the clock under Oak's wireless, and takes it down for anything the world raises", () => {
    expect(sceneSource.replace(/\s+/g, ' ')).toContain(
      'if (this.wireless) { if (this.radioBusy() || this.pendingHubTransition) { this.putWirelessAway(); } else { this.workWireless(deltaMs); return; } }',
    );
    // And it is on the per-raid reset list, because Phaser reuses the scene.
    const reset = sceneSource.slice(sceneSource.indexOf('private resetStateFromPreviousRaid('), sceneSource.indexOf('public create('));
    expect(reset).toContain('this.wireless = undefined;');
    // A hunter who catches the player is met from then on: the set knows their name and face.
    expect(sceneSource.match(/new SaveManager\(\)\.recordHunterMet\(/g)).toHaveLength(2);
  });
});

describe('raid resolution hand-off', () => {
  it('sends every way a raid can end to the one result screen', () => {
    // Three call sites resolved a raid in three different dialogue scripts. They
    // now build the same report and hand it to the same scene.
    expect(sceneSource).toContain("outcome: 'ESCAPED',");
    expect(sceneSource).toContain("outcome: 'WIPED',");
    // The clock running out is a timer ending, both times it is asked; only the
    // title's GIVE UP RAID names another, and the report is handed whichever it was.
    expect(sceneSource).toContain("private resolveExpiredRun(cause: 'timer' | 'given-up' = 'timer'): void {");
    expect(sceneSource.match(/this\.resolveExpiredRun\(\);/g)).toHaveLength(2);
    expect(sceneSource.match(/this\.resolveExpiredRun\('given-up'\);/g)).toHaveLength(1);
    expect(sceneSource).toMatch(/outcome: 'WIPED',\s+cause,/);
    expect(battleSceneSource).toContain("cause: 'defeated',");
    expect(sceneSource).toContain("this.scene.start('extraction', { report });");
    expect(battleSceneSource).toContain("this.scene.start('extraction', { report });");
    // Both scenes guard the hand-off: a dialogue completing behind a resolved
    // raid used to start the hub first and skip the screen entirely.
    expect(sceneSource).toContain('if (this.pendingResultScreen) {');
    expect(battleSceneSource).toContain('if (this.pendingResultScreen) {');
    // No resolution may narrate itself through the dialogue box any more.
    expect(sceneSource).not.toContain("'EXTRACTED!'");
    expect(sceneSource).not.toContain("'TIME EXPIRED - YOU WERE WIPED.'");
    expect(battleSceneSource).not.toContain("'YOU WERE WIPED.'");
  });

  it('settles every ending against the pack the raid actually came out with', () => {
    // The raid's supplies live in one Bag, balls included. A second ball counter
    // beside it was inventory the settlement could not see, which is why the
    // wipe report had to overwrite its ball line by hand after reading the bag
    // for everything else.
    expect(sceneSource).not.toContain('this.pokeBalls');
    expect(battleSceneSource).not.toContain('this.pokeBalls');
    expect(battleSceneSource).toContain('this.bag.remove(ball.id, 1)');
    // Both lost endings divide that pack the same way: a secured supply comes
    // home only if it was still in it, and only what was still in it was lost.
    // Secured is what the locker holds at the end, not at the door: a catch may
    // have put medicine out of it since (`run/catchKeptSafe.ts`).
    expect(sceneSource).toContain(
      'const wipe = buildWipeSettlement(snapshot.secureSlot.items ?? [], carriedOut);',
    );
    expect(battleSceneSource).toContain(
      'const wipe = buildWipeSettlement(snapshot.secureSlot.items ?? [], carriedOut);',
    );
    expect(sceneSource).toContain('items: wipe.destroyedItems },');
    expect(battleSceneSource).toContain('items: wipe.destroyedItems },');
    // (`session` is the raid's own session, held so a write storage refused can
    // be tried again at base - `run/unsavedEnding.ts`.)
    expect(sceneSource).toContain('{ ...session.stashSecureSlot, items: wipe.securedItems, caught: snapshot.caughtPokemon.filter(');
    expect(battleSceneSource).toContain('{ ...session.stashSecureSlot, items: wipe.securedItems, caught: snapshot.caughtPokemon.filter(');
    // And a survived raid banks the settlement's own gain rather than the
    // pickups it recorded: loot found and then drunk left the stash unchanged.
    expect(sceneSource).toContain('...settlement.supplies.filter(({ quantity }) => quantity > 0),');
    expect(sceneSource).not.toContain('...snapshot.foundItems,');
  });

  it('will not let the tap that closed the last battle line dismiss the result', () => {
    // Phaser captures SPACE and ENTER game-wide, so an overlay key listener
    // never sees them: the guard has to sit on the button the browser actually
    // activates, which also covers the mouse.
    expect(extractionSceneSource).toContain('const INPUT_LOCK_MS = 900;');
    expect(extractionSceneSource).toContain('control.disabled = true;');
    // A lost raid's card is the first thing up too (`run/lossMoment.ts`), so
    // every ending holds its way out for the same moment.
    expect(extractionSceneSource).toContain('this.showReport(INPUT_LOCK_MS);');
    expect(extractionSceneSource).not.toContain('SETTLED_LOCK_MS');
    expect(extractionSceneSource).toContain('this.time.delayedCall(lockMs, () => {');
    expect(extractionSceneSource).toContain('if (this.leaving || this.locked) {');
    // The cursor is only put down - on the first card with more to read, or
    // the button - once the button can act on the keypress.
    const unlock = extractionSceneSource.slice(extractionSceneSource.indexOf('delayedCall(lockMs'));
    expect(unlock.indexOf('control.disabled = false;')).toBeLessThan(unlock.indexOf('this.cursorToWhatIsRead();'));
    expect(extractionSceneSource).toContain("this.overlay.focus(READING_PANES, '[data-continue]');");
  });

  /**
   * Every way a raid ends comes home to the base map, and a browser with no
   * storage - which never reached a base in the first place - falls back to the
   * title screen rather than to a scene that would throw on an empty save.
   */
  it('keeps a way out of the result screen when the base scene is unavailable', () => {
    // Home is the base, or the map maker from a TRY IT (`maker/tryIt.ts`), and
    // whichever it is, a game without that scene still has the title.
    expect(sceneSource).toContain('const home = homeAfterRaid();');
    expect(sceneSource).toContain('if (this.scene.manager.keys[home.key]) {');
    expect(sceneSource).toContain("this.scene.start('title');");
    expect(battleSceneSource).toContain('if (this.scene.manager.keys[home.key]) {');
    expect(battleSceneSource).toContain("this.scene.start('title');");
    expect(extractionSceneSource).toContain('const reachable = this.scene.manager.keys[home.key];');
    expect(extractionSceneSource).toContain(
      "reachable ? this.scene.start(home.key, home.data) : this.scene.start('title')",
    );
  });
});

describe('the raid clock chip', () => {
  it('stays quiet for most of the raid and escalates as it runs out', () => {
    expect(raidClockView(RAID_DURATION_MS, false, ENRAGE_GRACE_MS)).toEqual({
      label: '5:00',
      tone: 'calm',
      pulses: false,
    });
    expect(raidClockView(RAID_CLOCK_CAUTION_MS, false, ENRAGE_GRACE_MS).tone).toBe('caution');
    expect(raidClockView(RAID_CLOCK_URGENT_MS, false, ENRAGE_GRACE_MS).tone).toBe('urgent');
  });

  it('only pulses once it is an alarm, so it can be ignored the rest of the time', () => {
    expect(raidClockView(RAID_CLOCK_CAUTION_MS, false, ENRAGE_GRACE_MS).pulses).toBe(false);
    expect(raidClockView(RAID_CLOCK_URGENT_MS, false, ENRAGE_GRACE_MS).pulses).toBe(true);
    expect(raidClockView(0, true, ENRAGE_GRACE_MS).pulses).toBe(true);
  });

  it('fires the flash and the warning sting on exactly the threshold it always did', () => {
    expect(raidClockAlertTier(RAID_CLOCK_URGENT_MS + 1)).toBe('normal');
    expect(raidClockAlertTier(RAID_CLOCK_URGENT_MS)).toBe('urgent');
    // Caution is a colour, not an interruption.
    expect(raidClockAlertTier(RAID_CLOCK_CAUTION_MS)).toBe('normal');
  });

  it('says a night raid is one on the clock, and nowhere else', () => {
    expect(raidClockView(RAID_DURATION_MS, false, ENRAGE_GRACE_MS, false, 'night')).toEqual({
      label: 'NIGHT 5:00',
      tone: 'calm',
      pulses: false,
    });
    expect(raidClockView(RAID_CLOCK_URGENT_MS, false, ENRAGE_GRACE_MS, false, 'night').tone).toBe('urgent');
    // The grace period is the number that decides the raid, whatever the hour.
    expect(raidClockView(0, true, 12_000, false, 'night').label).toBe('GET OUT 0:12');
  });

  it('says a dusk raid is one, for the secrets that wait on dusk (playtest 51, finding 11)', () => {
    expect(raidClockView(RAID_DURATION_MS, false, ENRAGE_GRACE_MS, false, 'dusk').label).toBe('DUSK 5:00');
    expect(raidLight({ night: false, conditions: { hour: 'dusk' } })).toBe('dusk');
    expect(raidLight({ night: true, conditions: { hour: 'night' } })).toBe('night');
    expect(raidLight({ night: false, conditions: { hour: 'day' } })).toBe('day');
    expect(raidLight({ night: false })).toBe('day');
    expect(raidLight(undefined)).toBe('day');
  });

  it('counts the grace period down once the raid clock is spent', () => {
    // Enrage used to replace the clock with a fixed sentence, so the fifteen
    // seconds that still decide the raid were the one number not on screen.
    expect(raidClockView(0, true, 12_000).label).toBe('GET OUT 0:12');
    expect(raidClockView(0, true, 0)).toEqual({
      label: 'GET OUT 0:00',
      tone: 'enraged',
      pulses: true,
    });
  });
});
