import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { FightTurn } from '../feel/fightTurns';
import { CELLS, TAKES, type RufusRefusing } from '../feel/rufusRefuses';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { pokemonTextureKey } from '../pokemon/pokemonSprites';
import { POKEMON_ICON_TEXTURE, pokemonIconFrames, pokemonSoleDrop } from '../world/pokemonFigures';
import type { HunterInFight, HunterStands } from './hunterInFight';

/** Every picture of him (`scripts/draw-rufus.mjs`). */
export const RUFUS_SHEET = { key: 'rufus-refuses', path: 'assets/trainers/rufus-refuses.png', size: 64 } as const;

/** Over the field, and lit when it goes dark for the last blow (1.9), but behind every Pokemon (2) and so under every plate. */
const CROWD_DEPTH = 1.905;
const HIS_DEPTH = 1.92;
/** His own MANKEY is in front of him, and so is the belt. */
const TAKER_DEPTH = 2.01;
const MANKEY = 56;
/** The rows of its picture there are over its feet, and from there to the middle of the belt it holds up. */
const PICTURE = 64;
const MANKEY_FEET = PICTURE - BATTLE_PIC_COORDS[MANKEY][0];
const OVER_ITS_HEAD = 43;

/**
 * Draws RUFUS through the fight for the CHAMPION BELT, whoever has come to watch it, and
 * his own MANKEY having it off him (`feel/rufusRefuses.ts` says who does what).
 */
export class RufusRefuses implements HunterInFight {
  private readonly scene: Phaser.Scene;
  private readonly refusing: RufusRefusing;
  private readonly him: Phaser.GameObjects.Image;
  private readonly taker: Phaser.GameObjects.Image;
  private readonly belt: Phaser.GameObjects.Image;
  private readonly crowd: Phaser.GameObjects.Image[] = [];
  /** Since he said the last one does not count: what is heard of it, once. */
  private answered: number | null = null;

  constructor(scene: Phaser.Scene, refusing: RufusRefusing) {
    this.scene = scene;
    this.refusing = refusing;
    this.him = scene.add.image(0, 0, RUFUS_SHEET.key, CELLS.smug).setDepth(HIS_DEPTH).setVisible(false);
    this.taker = scene.add.image(0, 0, pokemonTextureKey('front', MANKEY)).setDepth(TAKER_DEPTH).setVisible(false);
    this.belt = scene.add.image(0, 0, RUFUS_SHEET.key, CELLS.belt).setDepth(TAKER_DEPTH).setVisible(false);
  }

  public update(deltaMs: number, { x, y, scale, spots, teams }: HunterStands): void {
    this.refusing.update(deltaMs, teams.theirs);
    this.hears(deltaMs);
    const { cell, up, turned, taker, crowd } = this.refusing.seen();
    this.him.setFrame(cell).setFlipX(turned).setScale(scale).setPosition(x, Math.round(y) - up).setVisible(true);
    crowd.forEach(({ who, x: at, front, up: off, frame }, each) => {
      const one = (this.crowd[each] ??= this.scene.add
        .image(0, 0, POKEMON_ICON_TEXTURE, pokemonIconFrames(who)[0])
        // Its own picture looks to the left, and what it has come to see is on the right.
        .setOrigin(0.5, 1).setFlipX(true).setDepth(CROWD_DEPTH + front * 0.0001));
      one.setFrame(pokemonIconFrames(who)[frame]).setPosition(at, Math.round(spots.his.ground) + front + pokemonSoleDrop(who) - off);
    });
    this.taker.setVisible(taker !== null);
    this.belt.setVisible(taker?.belt === true);
    if (!taker) {
      return;
    }
    const feet = Math.round(spots.his.ground) - taker.up;
    const rows = Math.round(MANKEY_FEET * taker.out);
    this.taker
      .setFlipX(taker.turned)
      .setScale(scale)
      .setCrop(0, 0, PICTURE, PICTURE - MANKEY_FEET + rows)
      // Its feet on the ground, and what is not out of it yet still behind it.
      .setPosition(spots.his.x + taker.x, feet - (MANKEY_FEET - PICTURE / 2) * scale + (MANKEY_FEET - rows) * scale);
    this.belt.setScale(scale).setPosition(spots.his.x + taker.x, feet - OVER_ITS_HEAD * scale);
  }

  public turned(turn: FightTurn): void {
    this.refusing.turned(turn);
  }

  public aims(lands: number): void {
    this.refusing.aims(lands);
  }

  public struck(): void {
    this.refusing.struck();
  }

  /** The one that did not count: up it gets. */
  public again(): void {
    this.refusing.again();
    audioManager.play('crowdCheer');
  }

  public answers(): void {
    this.refusing.answers();
    this.answered = 0;
  }

  private hears(deltaMs: number): void {
    if (this.answered === null) {
      return;
    }
    const was = this.answered;
    this.answered += deltaMs;
    if (was < TAKES.has && this.answered >= TAKES.has) {
      audioManager.play('spin');
      audioManager.play('crowdRoar');
    }
  }
}
