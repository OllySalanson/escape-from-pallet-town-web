import type { Stand } from '../base/teamRoomArt';
import { bagStands, onTheCap, type RescueRoom } from '../base/rescueRoomArt';
import { hopsUp, rescueWords, THE_BAG, type RescueFriend, type RescueShown } from '../base/rescueShown';
import { fitsOnTheCap } from '../hub/capRider';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { levelText } from '../pokemon/levelText';
import { FINE_SCALE } from './fineFigure';
import { iconMarkup, itemIcon } from './icons';
import { boxAt, kitFoot, kitHouse, kitRoomScreen } from './kitRoomView';
import { dragSource, dropTarget } from './menuDrag';
import { escapeAttribute, pixelPokemonName, pixelPortrait } from './pixelUi';
import { standAt } from './teamView';

/**
 * RESCUE as it is laid over its painted room (`base/rescueRoomArt.ts`): the
 * player with whoever is on their cap, everybody else who is going round them,
 * their bag, and along the foot the one the cursor is on. The words and the
 * shapes only, so they are tested without a browser; `scenes/RescueScene.ts`
 * answers a press.
 */

/** A small picture drawn again for being seen this near (`ui/fineFigure.ts`). */
export interface NearPicture {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  /** The clear rows under it, so that it is stood on its own feet and not on its picture's edge. */
  readonly foot: number;
}

export interface RescueScreen {
  readonly room: RescueRoom;
  readonly shown: RescueShown;
  /** Played by finger: nothing is said of keys. */
  readonly touch: boolean;
  /** The player as they look, without the bag that stands in front of them, and the row of their frame their head starts at. */
  readonly you: NearPicture;
  readonly headTop: number;
  readonly bag: NearPicture;
  /** The strip of the hall's own fire, and how many pictures are on it. */
  readonly fire: { readonly src: string; readonly frames: number };
}

/** How far over their feet whoever is up there stands: sat down into their hair, never on the tip of it. */
export const seatOver = ({ you, headTop }: Pick<RescueScreen, 'you' | 'headTop'>): number => you.height - (headTop + 3) * FINE_SCALE - you.foot;

const picture = ({ src, foot }: NearPicture): string => `<img class="rescue-near" src="${src}" alt="" style="--foot:${foot}">`;

/** Their portrait, looking in at the player from the left as they do from the right. */
export function rescuePortrait({ pokemon }: RescueFriend, looksRight = false): string {
  const portrait = pixelPortrait(pokemon.base.dexId, pokemon.name, pokemon.shiny);
  return looksRight ? portrait.replace('px-portrait', 'px-portrait is-turned') : portrait;
}

function friendMarkup(friend: RescueFriend, stand: Stand, wide: number, middle: number): string {
  const { pokemon } = friend;
  const spoken = `${pokemon.name}, level ${pokemon.level}, ${friend.safe ? 'safe' : 'at risk'}`;
  return `<button type="button" class="team-one ${friend.rides ? 'is-rider' : 'is-home'}" data-mon="${escapeAttribute(friend.id)}" ${friend.partner ? '' : dragSource('one', friend.id)} ${
    friend.rides ? dropTarget('cap', 'all') : ''
  } aria-label="${escapeAttribute(spoken)}" style="${standAt(stand, wide, pokemon.base.dexId)}">${rescuePortrait(friend, !friend.rides && stand.x < middle)}${friend.safe ? kitHouse('Safe') : ''}</button>`;
}

/** The whole screen: what hangs from the rail, everybody stood round the player, the back row first, and the foot. */
export function rescueScreen(view: RescueScreen): string {
  const { room, shown, touch, you } = view;
  const { kit } = room;
  const cap = onTheCap(room, seatOver(view));
  const bagIn = bagStands(room);
  const bagSafe = shown.bag.safe.length > 0;
  const stood = shown.friends.map((friend, index) => {
    const stand = friend.rides ? cap : room.stands[index];
    return { y: friend.rides ? kit.stood + 1 : stand.y, markup: friendMarkup(friend, stand, friend.rides ? 50 : room.wide, kit.middle) };
  });
  const player = `<span class="rescue-you" data-you ${dropTarget('cap', 'all')} style="--x:${kit.middle};--y:${kit.stood};--wide:${you.width};--tall:${you.height};--foot:${you.foot}"><img src="${you.src}" alt=""></span><span class="team-seat" data-cap style="${standAt(cap, 50)}"></span>`;
  const bag =
    shown.bag.offered || bagSafe
      ? `<button type="button" class="team-one is-home rescue-bag" data-mon="${THE_BAG}" aria-label="${escapeAttribute(`${shown.bag.name}, ${bagSafe ? 'safe' : 'at risk'}`)}" style="${standAt(bagIn, 46)}">${picture(view.bag)}${bagSafe ? kitHouse('Safe') : ''}</button>`
      : `<span class="team-one is-home rescue-bag" style="${standAt(bagIn, 46)}">${picture(view.bag)}</span>`;
  const fires = kit.torches
    .map(({ x, y }, index) => `<i class="rescue-fire" style="--x:${x};--y:${y};--frames:${view.fire.frames};--beat:${index};background-image:url(${view.fire.src})"></i>`)
    .join('');
  const everybody = [...stood, { y: kit.stood, markup: player }, { y: kit.front, markup: bag }].sort((one, other) => one.y - other.y).map(({ markup }) => markup);
  return kitRoomScreen(
    room,
    {
      title: 'Rescue',
      touch,
      boards: [
        { side: 'left', attribute: 'data-bag-open', key: touch ? null : 'B', word: 'Bag', icon: itemIcon('raid-pack') },
        { side: 'right', attribute: 'data-team-open', key: touch ? null : 'P', word: 'Team', icon: iconMarkup('poke-ball', '') },
      ],
    },
    `${fires}<div class="team-lawn" data-floor ${dropTarget('floor', 'all')} style="${boxAt({ x: 0, y: kit.wallFoot, width: room.width, height: room.foot.y - 4 - kit.wallFoot })}"></div>${everybody.join('')}<div class="team-mark" data-mark hidden></div>`,
  );
}

/** Along the foot: who or what is chosen, what becomes of them if the raid is lost, and the press for them. */
export function rescueFoot(shown: RescueShown, chosen: string, touch: boolean): string {
  const words = rescueWords(shown, chosen, fitsOnTheCap);
  const friend = shown.friends.find(({ id }) => id === chosen);
  const kept = friend ? '' : shown.bag.safe.map(({ itemId, quantity }) => `<span class="rescue-kept">${itemIcon(itemId)}${quantity > 1 ? `<b>×${quantity}</b>` : ''}</span>`).join('');
  const name = friend ? `${pixelPokemonName(friend.pokemon)} <small>${levelText(friend.pokemon.level)}</small>` : escapeAttribute(shown.bag.name);
  return kitFoot(
    `${name}${words.fate === 'Safe' ? kitHouse('') : ''}`,
    `<span class="rescue-fate${words.fate === 'Safe' ? ' is-safe' : ''}">${words.fate}</span>${kept}`,
    [{ deed: 'act', key: 'ENTER', word: words.press, off: words.off, undoes: friend?.safe === true && !words.off }],
    touch,
  );
}

/** The one the cursor is on, pale up on the cap, when a press would put them there and there is nobody in the way. */
export function paleRider(shown: RescueShown, chosen: string): RescueFriend | undefined {
  return shown.friends.some(({ rides }) => rides) || !hopsUp(shown, chosen, fitsOnTheCap) ? undefined : shown.friends.find(({ id }) => id === chosen);
}

/** Them as they would be up there. */
export function paleOnTheCap(friend: RescueFriend): string {
  const [under, , lift] = BATTLE_PIC_COORDS[friend.pokemon.base.dexId] ?? [0, 0, 0, 0];
  return `<span class="team-pale" style="--sink:${under - lift}">${rescuePortrait(friend)}</span>`;
}
