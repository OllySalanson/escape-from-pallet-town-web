import { machinePress, type MachineShown, type WorkshopShown } from '../base/workshopShown';
import { NEAR, type HungMachine, type WorkshopRoom } from '../base/workshopRoomArt';
import { itemIcon } from './icons';
import { POSE_WIDE, POSES, REACH } from './brockAtWork';
import { boxAt, kitFoot, kitRoomScreen } from './kitRoomView';
import { BAY, type MachinePictures } from './machinePicture';
import { escapeAttribute } from './pixelUi';
import type { NearPicture } from './rescueScreen';
import { partTag } from './partTag';

/**
 * BROCK'S WORKSHOP as it is laid over its painted room
 * (`base/workshopRoomArt.ts`): every machine on his slate, in chalk until it
 * stands in the yard; the one the cursor is on between the player and BROCK at
 * the size it will be, its colours risen up it as far as its parts go; BROCK
 * beside it, knocking in the parts there are; what it takes at its foot; and along the foot of the screen what it does, with the
 * one press for it. The words and the shapes only, so they are tested without a
 * browser; `scenes/WorkshopScene.ts` answers a press.
 */

export interface WorkshopScreen {
  readonly room: WorkshopRoom;
  readonly shown: WorkshopShown;
  /** Played by finger: nothing is said of keys. */
  readonly touch: boolean;
  /**
   * The first time they are shown it, the one he means: it stands between them
   * and his slate is clean behind it, so there is one machine to look at, one
   * thing it does and one part it needs. The others are up there the next time.
   */
  readonly only?: string;
  /** The player as they look, turned to BROCK. */
  readonly you: NearPicture;
  readonly pictures: (id: string) => MachinePictures;
}

const placed = (left: number, top: number, width: number, height: number): string => boxAt({ x: left, y: top, width, height });

/** One machine on the slate: its box is what is pressed, and it stands on the foot of it. */
function hungMarkup(machine: MachineShown, { box, by }: HungMachine, pictures: MachinePictures, unseen: boolean): string {
  const [width, height] = [pictures.width / by, pictures.height / by];
  const src = machine.state === 'built' ? (by === 2 ? pictures.smallColour : pictures.colour) : by === 2 ? pictures.smallChalk : pictures.chalk;
  const spoken = `${machine.name}, ${{ built: 'built', ready: 'ready to build', short: 'parts still to find', waits: `after ${machine.after ?? 'another'}` }[machine.state]}`;
  return `<button type="button" class="works-hung is-${machine.state}${unseen ? ' is-unseen' : ''}" data-machine="${escapeAttribute(machine.id)}" aria-label="${escapeAttribute(spoken)}" style="${boxAt(box)}"><img src="${src}" alt="" style="--w:${width};--h:${height}"></button>`;
}

/** The gold corners round a machine on the slate, close about the drawing itself. */
export function markAt({ box, by }: HungMachine, { width, height }: Pick<MachinePictures, 'width' | 'height'>): string {
  const [wide, tall] = [width / by + 8, height / by + 8];
  return placed(Math.round(box.x + (box.width - wide) / 2), box.y + box.height + 4 - tall, wide, tall);
}

const figure = ({ src, width, height, foot }: NearPicture, x: number, y: number): string =>
  `<span class="rescue-you works-who" style="--x:${x};--y:${y};--wide:${width};--tall:${height};--foot:${foot}"><img src="${src}" alt=""></span>`;

/** The whole screen: the slate, the player, and room for the chosen machine with BROCK at it and its parts. */
export function workshopScreen({ room, shown, touch, only, you, pictures }: WorkshopScreen): string {
  const hung = room.hung
    .filter(({ id }) => only === undefined || id === only)
    .map((each) => {
      const machine = shown.machines.find(({ id }) => id === each.id);
      return machine ? hungMarkup(machine, each, pictures(each.id), only !== undefined) : '';
    })
    .join('');
  return kitRoomScreen(
    { ...room, signOver: room.middle },
    { title: 'Brock’s Workshop', touch, boards: [] },
    `${hung}${only === undefined ? '<div class="works-mark" data-mark></div>' : ''}<div class="works-near" data-near></div>${figure(you, room.middle - room.apart, room.stood)}<div class="works-floor" data-parts style="--x:${room.middle};--y:${room.parts}"></div>`,
  );
}

/** How far from the middle of the room BROCK stands to work on a machine: a hammer's length from its side, in steps of four. */
export function brockBeside(room: WorkshopRoom, { width }: Pick<MachinePictures, 'width'>): number {
  return Math.floor(Math.min(room.apart, (width * NEAR) / 2 + REACH) / 4) * 4;
}

export interface NearMachine {
  readonly machine: MachineShown;
  readonly room: WorkshopRoom;
  readonly pictures: MachinePictures;
  /** BROCK with his hammer, his poses side by side (`ui/brockAtWork.ts`). */
  readonly brock: NearPicture;
  /** Where he was at the last one, from the middle of the room. */
  readonly from?: number;
}

/** The chosen machine on the floor in its chalk: its colours as far up it as there are parts for, chalk over that, and BROCK at it. */
export function nearMachine({ machine: { share, state }, room, pictures, brock, from }: NearMachine): string {
  const [wide, tall] = [pictures.width * NEAR, pictures.height * NEAR];
  // Never quite none of it with a part in, and never quite all of it with one to find.
  const risen = share <= 0 ? 0 : share >= 1 ? tall : Math.max(2, Math.min(tall - 2, Math.round((tall * share) / 2) * 2));
  const at = placed(room.middle - pictures.width * (NEAR / 2), room.bay - tall, wide, tall);
  const beside = brockBeside(room, pictures);
  const bay = boxAt({ x: room.middle - pictures.width - BAY.beside, y: room.bay - BAY.behind, width: wide + BAY.beside * 2, height: BAY.behind + BAY.before });
  const him = `--x:${room.middle + beside};--y:${room.stood};--wide:${POSE_WIDE};--tall:${brock.height};--foot:${brock.foot};--from:${(from ?? beside) - beside}`;
  // One that stands, or that nothing has been found for, leaves him nothing to knock in.
  const working = risen > 0 && state !== 'built' ? ' is-working' : '';
  const drawn = `<span class="works-machine" style="${at};--tall:${tall};--risen:${risen}">${risen < tall ? `<img class="works-chalk" src="${pictures.nearChalk}" alt="">` : ''}${risen > 0 ? `<img class="works-risen" src="${pictures.nearColour}" alt="">` : ''}</span>`;
  return `<span class="works-now${working}"><img class="works-bay" src="${pictures.bay}" alt="" style="${bay}">${drawn}<span class="rescue-you works-who works-brock" style="${him}"><span class="works-pose"><img src="${brock.src}" alt="" style="--poses:${POSES}"></span></span></span>`;
}

/** What it still takes, lying at its foot. */
export function partsOnTheFloor({ parts }: MachineShown): string {
  return parts.length === 0 ? '' : `<span class="part-tags">${parts.map(({ itemId, quantity, held }) => partTag(itemIcon(itemId), quantity, held)).join('')}</span>`;
}

/** Along the foot: its name, what it does, and the press for it. */
export function workshopFoot(machine: MachineShown, touch: boolean): string {
  const { word, goes, filled } = machinePress(machine);
  return kitFoot(machine.name, escapeAttribute(machine.does), [{ deed: 'act', key: 'ENTER', word, off: goes === null, ...(goes === null && filled > 0 ? { filled } : {}) }], touch);
}
