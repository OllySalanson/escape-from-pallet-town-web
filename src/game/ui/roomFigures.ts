import type Phaser from 'phaser';
import { PARTNER_FRAME, partnerFrame } from '../base/partner';
import type { GroundTile, Put } from '../base/roomGround';
import type { Feet } from '../base/roomMeasures';
import type { Direction } from '../movement/gridMovement';
import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, getIdleFrame, getWalkFrames } from '../playerFrames';

/**
 * Whoever is stood in a painted room as they are out there: you in what you
 * have on and whoever is at your heel, off the very sheets the game draws them
 * from. FAVOURS and SETTINGS each have the two of you in front.
 */

/** What a place has to lend a room opened over it: the ground, the player's own sheet and their partner's. */
export interface RoomPlace {
  readonly ground?: GroundTile;
  readonly player?: string;
  readonly partner?: string | null;
  /** Their partner's number in the Pokédex, for its cry, and the name it answers to. */
  readonly partnerIs?: { readonly dexId: number; readonly name: string };
  /** There is a lot of white behind it - a fight's plates and its menu - so it is put further into the dark. */
  readonly crowded?: boolean;
}

/** A scene somebody is standing in, asked by a screen that can be opened anywhere. */
export interface StoodIn {
  hereWithYou(): RoomPlace;
}

/** A figure off its sheet: which frame of it, and how big the sheet and the frame are, in the sheet's own pixels. */
export interface FigureSheet {
  readonly url: string;
  readonly columns: number;
  readonly width: number;
  readonly height: number;
  readonly sheetHeight: number;
  /** The frame it stands in facing a way, in the one pose or the other. */
  readonly frame: (facing: Direction, pose?: 0 | 1) => number;
}

export interface RoomPeople {
  readonly you?: FigureSheet;
  /** Whoever is at your heel, unless they are in their ball. */
  readonly partner?: FigureSheet;
}

/** Where the two of you have your feet. */
export interface RoomPeoplePlaces {
  readonly width: number;
  readonly you: Feet;
  readonly partner: Feet;
}

export function figureStyle(sheet: FigureSheet, facing: Direction): string {
  const frame = sheet.frame(facing);
  return `--sheet:url('${sheet.url}');--wide:${sheet.width};--tall:${sheet.height};--across:${sheet.columns * sheet.width};--down:${sheet.sheetHeight};--col:${frame % sheet.columns};--row:${Math.floor(frame / sheet.columns)}`;
}

/** The two of you with your backs to us, and you alone in the middle. */
export function peopleMarkup({ you, partner }: RoomPeople, places: RoomPeoplePlaces): string {
  const figure = (sheet: FigureSheet, name: string, at: Feet): string =>
    `<i class="kit-figure ${name}" style="${figureStyle(sheet, 'up')};--x:${at.x};--y:${at.y};--z:${Math.round(at.y)}"></i>`;
  return `${you ? figure(you, 'kit-you', partner ? places.you : { ...places.you, x: places.width / 2 }) : ''}${partner ? figure(partner, 'kit-partner', places.partner) : ''}`;
}

/** Which way somebody in the middle turns to look at something round them. */
export function turnedTo(from: Feet, to: Feet): Direction {
  const [across, up] = [to.x - from.x, from.y - to.y];
  return Math.abs(across) <= Math.max(16, up) ? 'up' : across < 0 ? 'left' : 'right';
}

/** Turns one of the two of you where you stand. */
export function turnFigure(root: HTMLElement, name: 'kit-you' | 'kit-partner', sheet: FigureSheet | undefined, facing: Direction, pose: 0 | 1 = 0): void {
  const figure = root.querySelector<HTMLElement>(`.${name}`);
  if (figure && sheet) {
    const frame = sheet.frame(facing, pose);
    figure.style.setProperty('--col', String(frame % sheet.columns));
    figure.style.setProperty('--row', String(Math.floor(frame / sheet.columns)));
  }
}

/** A sheet the game has already, as the page can show it. */
function sheetOf(textures: Phaser.Textures.TextureManager | undefined, key: string | null | undefined, width: number, height: number, frame: FigureSheet['frame'] | null): FigureSheet | undefined {
  if (typeof document === 'undefined' || !key || !textures?.exists?.(key)) {
    return undefined;
  }
  const image = textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
  canvas.getContext('2d')?.drawImage(image, 0, 0);
  const columns = Math.floor(image.width / width);
  return { url: canvas.toDataURL(), columns, width, height, sheetHeight: image.height, frame: frame ?? ((facing, pose = 0) => (pose ? getWalkFrames(facing, columns)[0] : getIdleFrame(facing, columns))) };
}

/** The player in the clothes they have on, and whoever is at their heel. */
export function peopleOf(textures: Phaser.Textures.TextureManager | undefined, { player, partner }: RoomPlace): RoomPeople {
  return {
    you: sheetOf(textures, player, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT, null),
    partner: sheetOf(textures, partner, PARTNER_FRAME, PARTNER_FRAME, (facing, pose = 0) => partnerFrame(facing, pose)),
  };
}

const pictures = new Map<string, string>();

/** Painted once a pixel at a time, as something the page can show. */
export function pictureOf(key: string, width: number, height: number, paint: (put: Put) => void): string {
  let picture = pictures.get(key);
  if (picture === undefined) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d');
    paint((x, y, [r, g, b]) => {
      if (context) {
        context.fillStyle = `rgb(${r} ${g} ${b})`;
        context.fillRect(x, y, 1, 1);
      }
    });
    picture = canvas.toDataURL();
    pictures.set(key, picture);
  }
  return picture;
}
