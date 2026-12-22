import { machinePress, type MachineShown, type WorkshopShown } from '../base/workshopShown';
import { NEAR, type HungMachine, type WorkshopRoom } from '../base/workshopRoomArt';
import { itemIcon } from './icons';
import { boxAt, kitFoot, kitRoomScreen } from './kitRoomView';
import type { MachinePictures } from './machinePicture';
import { escapeAttribute } from './pixelUi';
import type { NearPicture } from './rescueScreen';
import { partTag } from './shopCard';

/**
 * BROCK'S WORKSHOP as it is laid over its painted room
 * (`base/workshopRoomArt.ts`): every machine on his slate, in chalk until it
 * stands in the yard; the one the cursor is on between the player and BROCK at
 * the size it will be, its colours risen up it as far as its parts go; the
 * parts at its foot; and along the foot of the screen what it does, with the
 * one press for it. The words and the shapes only, so they are tested without a
 * browser; `scenes/WorkshopScene.ts` answers a press.
 */

export interface WorkshopScreen {
  readonly room: WorkshopRoom;
  readonly shown: WorkshopShown;
  /** Played by finger: nothing is said of keys. */
  readonly touch: boolean;
  /** The player as they look, and BROCK, each turned to the other. */
  readonly you: NearPicture;
  readonly brock: NearPicture;
  readonly pictures: (id: string) => MachinePictures;
}

const placed = (left: number, top: number, width: number, height: number): string => boxAt({ x: left, y: top, width, height });

/** One machine on the slate: its box is what is pressed, and it stands on the foot of it. */
function hungMarkup(machine: MachineShown, { box, by }: HungMachine, pictures: MachinePictures): string {
  const [width, height] = [pictures.width / by, pictures.height / by];
  const src = machine.state === 'built' ? (by === 2 ? pictures.smallColour : pictures.colour) : by === 2 ? pictures.smallChalk : pictures.chalk;
  const spoken = `${machine.name}, ${{ built: 'built', ready: 'ready to build', short: 'parts still to find', waits: `after ${machine.after ?? 'another'}` }[machine.state]}`;
  return `<button type="button" class="works-hung is-${machine.state}" data-machine="${escapeAttribute(machine.id)}" aria-label="${escapeAttribute(spoken)}" style="${boxAt(box)}"><img src="${src}" alt="" style="--w:${width};--h:${height}"></button>`;
}

/** The gold corners round a machine on the slate, close about the drawing itself. */
export function markAt({ box, by }: HungMachine, { width, height }: Pick<MachinePictures, 'width' | 'height'>): string {
  const [wide, tall] = [width / by + 8, height / by + 8];
  return placed(Math.round(box.x + (box.width - wide) / 2), box.y + box.height + 4 - tall, wide, tall);
}

const figure = ({ src, width, height, foot }: NearPicture, x: number, y: number, who: string): string =>
  `<span class="rescue-you works-who" data-who="${who}" style="--x:${x};--y:${y};--wide:${width};--tall:${height};--foot:${foot}"><img src="${src}" alt=""></span>`;

/** The whole screen: the slate, the two of them, and room for the chosen machine and its parts. */
export function workshopScreen({ room, shown, touch, you, brock, pictures }: WorkshopScreen): string {
  const hung = room.hung
    .map((each) => {
      const machine = shown.machines.find(({ id }) => id === each.id);
      return machine ? hungMarkup(machine, each, pictures(each.id)) : '';
    })
    .join('');
  return kitRoomScreen(
    room,
    { title: 'Brock’s Workshop', touch, boards: [] },
    `${hung}<div class="works-mark" data-mark></div><div class="works-near" data-near></div>${figure(you, room.middle - room.apart, room.stood, 'you')}${figure(brock, room.middle + room.apart, room.stood, 'brock')}<div class="works-floor" data-parts style="--x:${room.middle};--y:${room.parts}"></div>`,
  );
}

/** The chosen machine on the floor between them: its colours as far up it as there are parts for, and chalk over that. */
export function nearMachine({ share }: MachineShown, room: WorkshopRoom, pictures: MachinePictures): string {
  const [wide, tall] = [pictures.width * NEAR, pictures.height * NEAR];
  // Never quite none of it with a part in, and never quite all of it with one to find.
  const risen = share <= 0 ? 0 : share >= 1 ? tall : Math.max(2, Math.min(tall - 2, Math.round((tall * share) / 2) * 2));
  const at = placed(room.middle - pictures.width * (NEAR / 2), room.bay - tall, wide, tall);
  return `<span class="works-machine" style="${at};--tall:${tall};--risen:${risen}">${risen < tall ? `<img class="works-chalk" src="${pictures.nearChalk}" alt="">` : ''}${risen > 0 ? `<img class="works-risen" src="${pictures.nearColour}" alt="">` : ''}</span>`;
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
